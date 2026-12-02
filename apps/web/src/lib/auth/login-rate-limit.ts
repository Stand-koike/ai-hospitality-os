/** プロセス再起動でバケットはリセットされます（README 参照）。 */

const LOCKOUT_MS = 90_000;
const MAX_FAILURES = 8;
const WINDOW_MS = 60_000;
const PIN_BUCKET = "_pin_global_";

type Bucket = { failures: number; lockedUntil: number; windowStart: number };
const buckets = new Map<string, Bucket>();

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

function bucketLocked(key: string, now: number): boolean {
  const cur = buckets.get(key);
  return Boolean(cur && cur.lockedUntil > now);
}

function bumpBucket(key: string, now: number) {
  let cur = buckets.get(key);
  if (!cur || now - cur.windowStart > WINDOW_MS) {
    cur = { failures: 0, lockedUntil: 0, windowStart: now };
  }
  cur.failures++;
  if (cur.failures >= MAX_FAILURES) {
    cur.lockedUntil = now + LOCKOUT_MS;
  }
  buckets.set(key, cur);
}

export function checkLoginAllowed(
  request: Request,
  staffName: string | null,
  pin?: string | null,
): boolean {
  const now = Date.now();
  const ipKey = bucketKey(clientAddressFromRequest(request), staffName);
  if (bucketLocked(ipKey, now)) return false;
  if (pin?.trim()) {
    const pinKey = `${PIN_BUCKET}::${pin.trim()}`;
    if (bucketLocked(pinKey, now)) return false;
  }
  return true;
}

export function recordLoginFailure(
  request: Request,
  staffName: string | null,
  pin?: string | null,
) {
  const now = Date.now();
  bumpBucket(bucketKey(clientAddressFromRequest(request), staffName), now);
  if (pin?.trim()) {
    bumpBucket(`${PIN_BUCKET}::${pin.trim()}`, now);
  }
}

export function recordLoginSuccess(
  request: Request,
  staffName: string | null,
  pin?: string | null,
) {
  buckets.delete(bucketKey(clientAddressFromRequest(request), staffName));
  if (pin?.trim()) {
    buckets.delete(`${PIN_BUCKET}::${pin.trim()}`);
  }
}

/** @deprecated use checkLoginAllowed */
export function checkLoginRateLimit(key: string): boolean {
  void key;
  return true;
}

/** @deprecated use clientAddressFromRequest */
export function clientKeyFromRequest(request: Request): string {
  return clientAddressFromRequest(request);
}