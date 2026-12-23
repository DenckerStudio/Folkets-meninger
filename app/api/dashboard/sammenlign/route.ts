import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  SAMMENLIGN_PUBLIC_IP_LIMIT,
  SAMMENLIGN_PUBLIC_IP_WINDOW_MS,
  sammenlignPublicRateLimitKey,
} from '@/lib/sammenlign/public-api';
import { computeSammenlign, SammenlignServiceError } from '@/lib/sammenlign/service';
import { parseSammenlignSearchParams } from '@/lib/sammenlign/validation';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

async function rateLimit(request: Request): Promise<NextResponse | null> {
  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(
    sammenlignPublicRateLimitKey(ip),
    SAMMENLIGN_PUBLIC_IP_LIMIT,
    SAMMENLIGN_PUBLIC_IP_WINDOW_MS,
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
  const parsed = parseSammenlignSearchParams(searchParams);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const payload = await computeSammenlign(parsed.mode, parsed.ids);
    return NextResponse.json({ ok: true, ...payload });
  } catch (error) {
    if (error instanceof SammenlignServiceError) {
      const status = error.code === 'not_found' ? 404 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    console.error('[sammenlign] compute failed', error);
    return NextResponse.json({ error: 'Kunne ikke beregne sammenligning' }, { status: 500 });
  }
}