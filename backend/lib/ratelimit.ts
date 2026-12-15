/**
 * In-memory rate limiter (DB-backed OTP send limits in otp.ts cover the
 * cross-process case). Swap for Upstash Redis by replacing `hit` if desired.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

/** Returns true when the request is allowed, false when over the limit. */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

export function clientIp(req: { ip?: string; headers: Record<string, any> }): string {
  return (
    req.ip ||
    String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    "unknown"
  );
}

// Opportunistic cleanup so the map cannot grow without bound.
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 60_000).unref();
