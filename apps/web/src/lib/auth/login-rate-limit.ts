const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 12;

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function checkLoginRateLimit(key: string): boolean {
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || now >= cur.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (cur.count >= MAX_ATTEMPTS) return false;
  cur.count++;
  return true;
}

export function clientKeyFromRequest(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip") ?? "local";
}