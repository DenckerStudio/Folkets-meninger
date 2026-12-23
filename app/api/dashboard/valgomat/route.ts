import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import { loadValgomatPublicDeck } from '@/lib/valgomat/public-deck';
import {
  parseValgomatPublicComputeBody,
  VALGOMAT_PUBLIC_IP_LIMIT,
  VALGOMAT_PUBLIC_IP_WINDOW_MS,
  valgomatPublicRateLimitKey,
} from '@/lib/valgomat/public-api';
import { getValgomatPayloadFromEngagedStances, ValgomatServiceError } from '@/lib/valgomat/service';

export const dynamic = 'force-dynamic';

async function rateLimit(request: Request): Promise<NextResponse | null> {
  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(
    valgomatPublicRateLimitKey(ip),
    VALGOMAT_PUBLIC_IP_LIMIT,
    VALGOMAT_PUBLIC_IP_WINDOW_MS,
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

  const deck = await loadValgomatPublicDeck();
  if (!deck.ok) {
    return NextResponse.json({ error: deck.error }, { status: 503 });
  }

  return NextResponse.json({ ok: true, items: deck.items });
}

export async function POST(request: Request) {
  const limited = await rateLimit(request);
  if (limited) return limited;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseValgomatPublicComputeBody(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  try {
    const payload = await getValgomatPayloadFromEngagedStances(parsed.stances);
    return NextResponse.json(payload);
  } catch (e) {
    if (e instanceof ValgomatServiceError) {
      return NextResponse.json({ error: e.message }, { status: 500 });
    }
    console.error('valgomat public compute:', e);
    return NextResponse.json({ error: 'Kunne ikke beregne valgomat' }, { status: 500 });
  }
}