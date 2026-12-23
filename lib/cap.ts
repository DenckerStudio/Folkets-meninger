import { capTokenKeyFromClientToken } from '@/lib/cap/token-key';
import { consumeCapIssuedToken } from '@/lib/cap/store';
import {
  CAP_VERIFICATION_FAILED_ERROR,
  CAP_VERIFICATION_REQUIRED_ERROR,
} from '@/lib/cap/messages';
import { NextResponse } from 'next/server';

export {
  CAP_UNAVAILABLE_ERROR,
  CAP_VERIFICATION_FAILED_ERROR,
  CAP_VERIFICATION_REQUIRED_ERROR,
} from '@/lib/cap/messages';

export type VerifyCapTokenOptions = {
  scope?: string;
};

export type VerifyCapTokenResult =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'invalid' | 'replay' | 'scope' };

export async function verifyCapToken(
  token: unknown,
  opts: VerifyCapTokenOptions = {},
): Promise<VerifyCapTokenResult> {
  if (typeof token !== 'string' || !token.trim()) {
    return { ok: false, reason: 'missing' };
  }

  const tokenKey = capTokenKeyFromClientToken(token);
  if (!tokenKey) {
    return { ok: false, reason: 'invalid' };
  }

  const consumed = await consumeCapIssuedToken(tokenKey, opts.scope ?? null);
  if (!consumed) {
    return { ok: false, reason: 'replay' };
  }

  return { ok: true };
}

export function capForbiddenResponse(
  reason: 'missing' | 'invalid' | 'replay' | 'scope',
) {
  if (reason === 'missing') {
    return NextResponse.json({ error: CAP_VERIFICATION_REQUIRED_ERROR }, { status: 403 });
  }
  return NextResponse.json({ error: CAP_VERIFICATION_FAILED_ERROR }, { status: 403 });
}

export async function requireCapTokenInBody(
  body: Record<string, unknown>,
  scope?: string,
): Promise<NextResponse | null> {
  const result = await verifyCapToken(body.capToken, { scope });
  if (result.ok) {
    return null;
  }
  return capForbiddenResponse(result.reason);
}