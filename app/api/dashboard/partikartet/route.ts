import { NextResponse } from 'next/server';
import { getCachedPartikartet } from '@/lib/partikartet/get-cached';
import { parsePartikartetSearchParams } from '@/lib/partikartet/filters';
import {
  PARTIKARTET_PUBLIC_IP_LIMIT,
  PARTIKARTET_PUBLIC_IP_WINDOW_MS,
  partikartetPublicRateLimitKey,
} from '@/lib/partikartet/public-api';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const revalidate = 3600;

async function rateLimit(request: Request): Promise<NextResponse | null> {
  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(
    partikartetPublicRateLimitKey(ip),
    PARTIKARTET_PUBLIC_IP_LIMIT,
    PARTIKARTET_PUBLIC_IP_WINDOW_MS,
  );
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      },
    );
  }
  return null;
}

export async function GET(request: Request) {
  const limited = await rateLimit(request);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const { filters, pairPartyA, pairPartyB } = parsePartikartetSearchParams(searchParams);

  try {
    const { payload, bypassLongLivedCache } = await getCachedPartikartet(
      filters,
      pairPartyA,
      pairPartyB,
    );
    return NextResponse.json(payload, {
      headers: bypassLongLivedCache ? { 'Cache-Control': 'no-store' } : undefined,
    });
  } catch (error) {
    console.error('[partikartet] compute failed', error);
    return NextResponse.json({ error: 'Kunne ikke laste partikartet' }, { status: 500 });
  }
}