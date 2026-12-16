// Shared in-memory rate limiter for server API routes (re-audit S4).
//
// SERVER ONLY — imported by *.server.ts handlers behind API routes.
//
// Deliberately simple, same trade-off as the lead-endpoint limiter in
// leads.functions.ts: per-instance sliding window, resets on cold start /
// deploy, so it blunts floods, credential guessing and push-spam bursts
// rather than guaranteeing a hard global cap. A hard cap needs platform
// rate limiting (Vercel WAF) or a shared store — see the re-audit notes.
// The DB-side caps in reaudit-fixes-migration.sql are the durable layer
// for request creation; this is the cheap first line for HTTP surfaces.

const buckets = new Map<string, number[]>();
const MAX_BUCKETS = 10_000;

/**
 * Best-effort client IP. On Vercel, x-real-ip is set by the platform and
 * cannot be spoofed by the client; x-forwarded-for is only a fallback
 * (its first hop can be client-supplied on some proxies).
 */
export function clientIpFromRequest(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  return forwarded || "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the oldest hit in the window expires (0 if allowed). */
  retryAfterSeconds: number;
}

/**
 * Records a hit for `key` and reports whether it is within
 * `limit` hits per `windowMs`. Blocked hits are NOT recorded, so a
 * client that backs off recovers as soon as the window slides.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((hits[0] + windowMs - now) / 1000),
      ),
    };
  }
  hits.push(now);
  buckets.set(key, hits);
  pruneIfNeeded(cutoff);
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Checks a bucket WITHOUT recording a hit — for failure counters, where
 * the hit is only recorded (via rateLimit) when the attempt actually
 * fails, but the gate must be checked before doing expensive work
 * (e.g. a Supabase auth call per guessed JWT).
 */
export function rateLimitExceeded(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((hits[0] + windowMs - now) / 1000),
      ),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function pruneIfNeeded(cutoff: number): void {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, hits] of buckets) {
    const live = hits.filter((t) => t > cutoff);
    if (live.length === 0) buckets.delete(key);
    else buckets.set(key, live);
  }
  // Still oversized (active flood with many keys): drop everything rather
  // than grow without bound. Losing counters mid-flood is the safer
  // failure mode for a best-effort limiter.
  if (buckets.size > MAX_BUCKETS) buckets.clear();
}
