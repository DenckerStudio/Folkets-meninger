export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSeconds: number };

export const MAX_LOCAL_BUCKETS = 10_000;

type Bucket = { key: string; count: number; resetAt: number; index: number };
const buckets = new Map<string, Bucket>();
// One heap entry per bucket. Changing a deadline never appends stale entries.
const expiry: Bucket[] = [];

function put(index: number, bucket: Bucket) {
  bucket.index = index;
  expiry[index] = bucket;
}

function siftDown(bucket: Bucket) {
  let i = bucket.index;
  while (2 * i + 1 < expiry.length) {
    let child = 2 * i + 1;
    if (expiry[child + 1]?.resetAt < expiry[child].resetAt) child++;
    if (expiry[child].resetAt >= bucket.resetAt) break;
    put(i, expiry[child]);
    i = child;
  }
  put(i, bucket);
}

function reclaim(now: number) {
  for (let i = 0; i < 8 && expiry[0]?.resetAt <= now; i++) {
    buckets.delete(expiry[0].key);
    const last = expiry.pop()!;
    if (expiry.length) {
      put(0, last);
      siftDown(last);
    }
  }
}

export function validRateLimitInput(key: string, limit: number, windowMs: number) {
  return typeof key === 'string' && key.trim().length > 0 &&
    Number.isSafeInteger(limit) && limit > 0 && limit <= 2147483647 &&
    Number.isSafeInteger(windowMs) && windowMs > 0 && windowMs <= 2147483647000;
}

/** Process-local fallback when Postgres rate limit RPC is unavailable. */
export function checkRateLimitMemory(
  key: string,
  limit: number,
  windowMs: number,
  onCapacity?: () => void,
): RateLimitResult {
  if (!validRateLimitInput(key, limit, windowMs)) return { ok: false, retryAfterSeconds: 1 };
  // Mirror left(btrim(p_bucket_key), 512) without retaining a large input string.
  const localKey = Array.from(key.trim().slice(0, 1024)).slice(0, 512).join('');
  const now = Date.now();
  reclaim(now);
  const bucket = buckets.get(localKey);
  if (!bucket) {
    if (buckets.size >= MAX_LOCAL_BUCKETS) {
      onCapacity?.();
      return { ok: false, retryAfterSeconds: Math.max(1, Math.min(60, Math.ceil((expiry[0].resetAt - now) / 1000))) };
    }
    const fresh = { key: localKey, count: 1, resetAt: now + windowMs, index: expiry.length };
    let i = fresh.index;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (expiry[parent].resetAt <= fresh.resetAt) break;
      put(i, expiry[parent]);
      i = parent;
    }
    put(i, fresh);
    buckets.set(localKey, fresh);
    return { ok: true, remaining: limit - 1 };
  }
  if (now >= bucket.resetAt) {
    // More than eight expired together. Renew this key in place.
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
    siftDown(bucket);
  }
  if (bucket.count >= limit) {
    return { ok: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count };
}
