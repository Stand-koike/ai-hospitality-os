/** プロセス再起動でバケットは DB により維持 */

import { getSqlite } from "@/db/client";

const LOCKOUT_MS = 90_000;
const MAX_FAILURES = 8;
const WINDOW_MS = 60_000;
const PIN_BUCKET = "_pin_global_";

function trustForwardedFor(): boolean {
  return process.env.TRUSTED_PROXY === "1";
}

/** クライアントの直接接続元（X-Real-IP / XFF は TRUSTED_PROXY=1 のときのみ） */
export function clientAddressFromRequest(request: Request): string {
  if (trustForwardedFor()) {
    const fwd = request.headers.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0]?.trim() ?? "unknown";
    const real = request.headers.get("x-real-ip");
    if (real) return real.trim();
  }
  return "socket-local";
}

function bucketKey(ip: string, staffName: string | null): string {
  const name = staffName?.trim() || "_anon";
  return `${ip}::${name}`;
}

type Bucket = { failures: number; lockedUntil: number; windowStart: number };

function readBucket(key: string): Bucket | null {
  const row = getSqlite()
    .prepare(
      "SELECT failures, locked_until, window_start FROM login_rate_buckets WHERE bucket_key = ?",
    )
    .get(key) as
    | { failures: number; locked_until: number; window_start: number }
    | undefined;
  if (!row) return null;
  return {
    failures: row.failures,
    lockedUntil: row.locked_until,
    windowStart: row.window_start,
  };
}

function writeBucket(key: string, b: Bucket) {
  getSqlite()
    .prepare(
      "INSERT OR REPLACE INTO login_rate_buckets (bucket_key, failures, locked_until, window_start) VALUES (?, ?, ?, ?)",
    )
    .run(key, b.failures, b.lockedUntil, b.windowStart);
}

function deleteBucket(key: string) {
  getSqlite()
    .prepare("DELETE FROM login_rate_buckets WHERE bucket_key = ?")
    .run(key);
}

function bucketLocked(key: string, now: number): boolean {
  const cur = readBucket(key);
  return Boolean(cur && cur.lockedUntil > now);
}

function bumpBucket(key: string, now: number) {
  let cur = readBucket(key);
  if (!cur || now - cur.windowStart > WINDOW_MS) {
    cur = { failures: 0, lockedUntil: 0, windowStart: now };
  }
  cur.failures++;
  if (cur.failures >= MAX_FAILURES) {
    cur.lockedUntil = now + LOCKOUT_MS;
  }
  writeBucket(key, cur);
}

export function checkLoginAllowed(
  request: Request,
  staffName: string | null,
  pin?: string | null,
): boolean {
  const now = Date.now();
  const ipKey = bucketKey(clientAddressFromRequest(request), staffName);
  if (bucketLocked(ipKey, now)) return false;
  const pinKey = `${PIN_BUCKET}::shared`;
  if (bucketLocked(pinKey, now)) return false;
  void pin;
  return true;
}

export function recordLoginFailure(
  request: Request,
  staffName: string | null,
  _pin?: string | null,
) {
  const now = Date.now();
  bumpBucket(bucketKey(clientAddressFromRequest(request), staffName), now);
  bumpBucket(`${PIN_BUCKET}::shared`, now);
}

export function recordLoginSuccess(
  request: Request,
  staffName: string | null,
  _pin?: string | null,
) {
  deleteBucket(bucketKey(clientAddressFromRequest(request), staffName));
  deleteBucket(`${PIN_BUCKET}::shared`);
}

export function clientKeyFromRequest(request: Request): string {
  return clientAddressFromRequest(request);
}