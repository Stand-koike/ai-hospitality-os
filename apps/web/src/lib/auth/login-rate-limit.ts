/** PIN 失敗は per IP+表示名 で遅延、全体は緩やかなスローダウンのみ（完全ロックアウトしない） */

import { getSqlite } from "@/db/client";

const MAX_DELAY_MS = 30_000;
const WINDOW_MS = 60_000;
const GLOBAL_DELAY_PER_FAIL_MS = 900;
const GLOBAL_MAX_DELAY_MS = 35_000;
const GLOBAL_FAILURE_BURST = 12;
const PIN_BUCKET = "_pin_global_::slowdown";

function trustForwardedFor(): boolean {
  return process.env.TRUSTED_PROXY === "1";
}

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

type Bucket = {
  failures: number;
  nextAllowedAt: number;
  windowStart: number;
};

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
    nextAllowedAt: row.locked_until,
    windowStart: row.window_start,
  };
}

function writeBucket(key: string, b: Bucket) {
  getSqlite()
    .prepare(
      "INSERT OR REPLACE INTO login_rate_buckets (bucket_key, failures, locked_until, window_start) VALUES (?, ?, ?, ?)",
    )
    .run(key, b.failures, b.nextAllowedAt, b.windowStart);
}

function delayForFailures(failures: number): number {
  return Math.min(MAX_DELAY_MS, failures * failures * 400 + failures * 500);
}

function bucketWaitMs(bucket: Bucket | null, now: number): number {
  if (!bucket) return 0;
  return Math.max(0, bucket.nextAllowedAt - now);
}

/** 429 は IP+表示名バケットのみ。グローバルは遅延のみ（他者をブロックしない） */
export function checkLoginAllowed(
  request: Request,
  staffName: string | null,
): boolean {
  const now = Date.now();
  const ipKey = bucketKey(clientAddressFromRequest(request), staffName);
  return bucketWaitMs(readBucket(ipKey), now) <= 0;
}

export function globalLoginSlowdownMs(): number {
  const g = readBucket(PIN_BUCKET);
  return bucketWaitMs(g, Date.now());
}

export function recordLoginFailure(
  request: Request,
  staffName: string | null,
) {
  const now = Date.now();
  const ipKey = bucketKey(clientAddressFromRequest(request), staffName);
  let cur = readBucket(ipKey);
  if (!cur || now - cur.windowStart > WINDOW_MS) {
    cur = { failures: 0, nextAllowedAt: 0, windowStart: now };
  }
  cur.failures++;
  cur.nextAllowedAt = now + delayForFailures(cur.failures);
  writeBucket(ipKey, cur);

  let g = readBucket(PIN_BUCKET);
  if (!g || now - g.windowStart > WINDOW_MS * 10) {
    g = { failures: 0, nextAllowedAt: 0, windowStart: now };
  }
  g.failures++;
  const linear = g.failures * GLOBAL_DELAY_PER_FAIL_MS;
  const burst =
    g.failures > GLOBAL_FAILURE_BURST
      ? (g.failures - GLOBAL_FAILURE_BURST) * (g.failures - GLOBAL_FAILURE_BURST) * 90
      : 0;
  const gDelay = Math.min(GLOBAL_MAX_DELAY_MS, linear + burst);
  g.nextAllowedAt = Math.max(g.nextAllowedAt, now + gDelay);
  writeBucket(PIN_BUCKET, g);
}

export function recordLoginSuccess(
  request: Request,
  staffName: string | null,
) {
  const ipKey = bucketKey(clientAddressFromRequest(request), staffName);
  getSqlite()
    .prepare("DELETE FROM login_rate_buckets WHERE bucket_key = ?")
    .run(ipKey);
}

export function clientKeyFromRequest(request: Request): string {
  return clientAddressFromRequest(request);
}