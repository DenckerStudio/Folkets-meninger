import { NextResponse } from 'next/server';
import { generateChallenge } from 'capjs-core';
import { buildCapChallengeOptions } from '@/lib/cap/challenge-options';
import { CAP_UNAVAILABLE_ERROR } from '@/lib/cap/messages';
import { getCapSecret } from '@/lib/cap/secret';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rate = await checkRateLimit(`cap-challenge:${trustedClientIp(request)}`, 30, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { error: 'For mange forespørsler. Prøv igjen om litt.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.retryAfterSeconds) },
      },
    );
  }

  let secret: string;
  try {
    secret = getCapSecret();
  } catch {
    return NextResponse.json({ error: CAP_UNAVAILABLE_ERROR }, { status: 503 });
  }

  const url = new URL(request.url);
  const action = url.searchParams.get('action')?.trim();
  const scope = action && action.length <= 64 ? action : undefined;

  try {
    const challenge = await generateChallenge(secret, buildCapChallengeOptions(scope));
    return NextResponse.json(challenge);
  } catch (error) {
    console.error('[cap] challenge failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: CAP_UNAVAILABLE_ERROR }, { status: 503 });
  }
}