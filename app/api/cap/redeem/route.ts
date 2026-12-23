import { NextResponse } from 'next/server';
import { validateChallenge, type ValidateChallengeBody } from 'capjs-core';
import { claimCapChallengeNonce, storeCapIssuedToken } from '@/lib/cap/store';
import { CAP_UNAVAILABLE_ERROR } from '@/lib/cap/messages';
import { getCapSecret } from '@/lib/cap/secret';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rate = await checkRateLimit(`cap-redeem:${trustedClientIp(request)}`, 40, 60_000);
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

  let body: ValidateChallengeBody;
  try {
    body = (await request.json()) as ValidateChallengeBody;
  } catch {
    return NextResponse.json({ success: false, reason: 'invalid_body' }, { status: 400 });
  }

  try {
    const result = await validateChallenge(secret, body, {
      consumeNonce: claimCapChallengeNonce,
      request: {
        method: request.method,
        url: request.url,
        headers: request.headers,
      },
    });

    if (!result.success) {
      return NextResponse.json(result, { status: 400 });
    }

    if (result.tokenKey) {
      const ttlMs = Math.max(1, result.expires - Date.now());
      await storeCapIssuedToken(result.tokenKey, ttlMs, result.scope);
    }

    return NextResponse.json({
      success: true,
      token: result.token,
      expires: result.expires,
    });
  } catch (error) {
    console.error('[cap] redeem failed', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: CAP_UNAVAILABLE_ERROR }, { status: 503 });
  }
}