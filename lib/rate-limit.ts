import { checkRateLimitMemory, validRateLimitInput, type RateLimitResult } from '@/lib/rate-limit-memory';

export type { RateLimitResult };

type Reason = 'unconfigured' | 'network' | 'timeout' | 'server' | 'capacity' | 'invalid' | 'rejected';
const nextWarning = new Map<Reason, number>();

function warn(reason: Reason, mode: 'process-local' | 'denied') {
  const now = Date.now();
  if (now < (nextWarning.get(reason) ?? 0)) return;
  nextWarning.set(reason, now + 60_000);
  console.warn('[rate-limit] degraded', { reason, mode });
}

function deny(reason: Reason): RateLimitResult {
  warn(reason, 'denied');
  return { ok: false, retryAfterSeconds: 1 };
}

function parseRpcResult(data: unknown, limit: number): RateLimitResult {
  if (!data || typeof data !== 'object') return deny('invalid');
  const { ok, remaining, retryAfterSeconds } = data as Record<string, unknown>;
  if (ok === true && typeof remaining === 'number' && Number.isSafeInteger(remaining) &&
      remaining >= 0 && remaining < limit && retryAfterSeconds === 0) {
    return { ok, remaining };
  }
  if (ok === false && remaining === 0 && typeof retryAfterSeconds === 'number' &&
      Number.isSafeInteger(retryAfterSeconds) && retryAfterSeconds > 0) {
    return { ok, retryAfterSeconds };
  }
  return deny('invalid');
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  if (!validRateLimitInput(key, limit, windowMs)) return deny('invalid');
  function fallback(reason: Reason) {
    warn(reason, 'process-local');
    return checkRateLimitMemory(key, limit, windowMs, () => warn('capacity', 'denied'));
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return fallback('unconfigured');
  }

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2_500);
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/check_api_rate_limit`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        p_bucket_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      }),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (res.redirected || res.type === 'opaqueredirect') return deny('rejected');
    if (res.status >= 500) return fallback('server');
    if (res.status !== 200) return deny('rejected');
    try {
      return parseRpcResult(await res.json(), limit);
    } catch {
      return controller.signal.aborted ? fallback('timeout') : deny('invalid');
    }
  } catch {
    return fallback(controller.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timeout);
  }
}

/** Paths that get write/expensive rate limits (per IP). */
export function getRateLimitPolicy(
  pathname: string,
  method = 'GET',
): { limit: number; windowMs: number } | null {
  if (pathname.startsWith('/api/vote') || pathname.startsWith('/api/stance')) {
    return { limit: 30, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/polls') && method.toUpperCase() === 'POST') {
    return { limit: 10, windowMs: 60_000 };
  }
  if (/^\/api\/sak\/[^/]+\/ai-summary/.test(pathname)) {
    return { limit: 20, windowMs: 60_000 };
  }
  if (/^\/api\/sak\/[^/]+\/impact/.test(pathname)) {
    return { limit: 20, windowMs: 60_000 };
  }
  if (/^\/api\/sak\/[^/]+\/knowledge/.test(pathname)) {
    return { limit: 30, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/opinions')) {
    return { limit: 20, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/feedback')) {
    return { limit: 8, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/contact')) {
    return { limit: 8, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/suggestions')) {
    return { limit: 8, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/hearings') && method.toUpperCase() === 'POST') {
    return { limit: 12, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/chat')) {
    return { limit: 20, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/dashboard/utforsk/issue-search')) {
    return { limit: 30, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/dashboard/sammenlign')) {
    return { limit: 20, windowMs: 60_000 };
  }
  if (/^\/api\/admin\/research\/(topics|issues)\/[^/]+\/more-sources/.test(pathname)) {
    return { limit: 12, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/byok')) {
    return { limit: 20, windowMs: 60_000 };
  }
  if (
    pathname.startsWith('/api/stemme-plus/checkout') ||
    pathname.startsWith('/api/stemme-plus/portal') ||
    pathname.startsWith('/api/stemme-plus/donate')
  ) {
    return { limit: 10, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/img')) {
    return { limit: 120, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/tts')) {
    return { limit: 30, windowMs: 60_000 };
  }
  if (pathname.startsWith('/api/pdf')) {
    return { limit: 12, windowMs: 60_000 };
  }
  return null;
}
