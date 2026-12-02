/** プロセス再起動でバケットはリセットされます（README 参照）。 */

const LOCKOUT_MS = 3 * 60_000;
const MAX_FAILURES = 8;
const WINDOW_MS = 60_000;

type Bucket = { failures: number; lockedUntil: number; windowStart: number };
const buckets = new Map<string, Bucket>();

function trustForwardedFor(): boolean {
  return process.env.TRUSTED_PROXY === "1";
}

/** クライアントの直接接続元（X-Forwarded-For は TRUSTED_PROXY=1 のときのみ） */
export function clientAddressFromRequest(request: Request): string {
  if (trustForwardedFor()) {
    const fwd = request.headers.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0]?.trim() ?? "unknown";
  }
  return request.headers.get("x-real-ip") ?? "socket-local";
}

function bucketKey(ip: string, staffName: string | null): string {
  const name = staffName?.trim() || "_anon";
  return `${ip}::${name}`;
}

export function checkLoginAllowed(request: Request, staffName: string | null): boolean {
  const now = Date.now();
  const key = bucketKey(clientAddressFromRequest(request), staffName);
  const cur = buckets.get(key);
  if (cur && cur.lockedUntil > now) return false;
  return true;
}

export function recordLoginFailure(request: Request, staffName: string | null) {
  const now = Date.now();
  const key = bucketKey(clientAddressFromRequest(request), staffName);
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

export function recordLoginSuccess(request: Request, staffName: string | null) {
  const key = bucketKey(clientAddressFromRequest(request), staffName);
  buckets.delete(key);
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