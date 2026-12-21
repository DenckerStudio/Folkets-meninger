import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** Keep in sync with `lib/cms/sso-token.ts` (re-export for fm-web / fm-admin). */
export const FM_CMS_SSO_MAX_TTL_SEC = 30;
export const FM_CMS_SSO_MAX_FUTURE_SKEW_SEC = 35;

export type CmsSsoTokenPayload = {
  email: string;
  exp: number;
  nonce: string;
  iat?: number;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeCmsSsoEmail(email: string): string {
  return email.trim().toLowerCase();
}

function encodePayloadPart(payload: CmsSsoTokenPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function signPayloadPart(payloadPart: string, secret: string): string {
  return createHmac('sha256', secret).update(payloadPart).digest('base64url');
}

function safeEqualBase64Url(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'base64url');
    const bufB = Buffer.from(b, 'base64url');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export type CreateCmsSsoTokenArgs = {
  email: string;
  secret: string;
  nowMs?: number;
  nonce?: string;
};

export function createCmsSsoToken(args: CreateCmsSsoTokenArgs): string {
  const secret = args.secret.trim();
  const nowSec = Math.floor((args.nowMs ?? Date.now()) / 1000);
  const payload: CmsSsoTokenPayload = {
    email: normalizeCmsSsoEmail(args.email),
    exp: nowSec + FM_CMS_SSO_MAX_TTL_SEC,
    nonce: args.nonce ?? randomBytes(16).toString('hex'),
    iat: nowSec,
  };
  const payloadPart = encodePayloadPart(payload);
  return `${payloadPart}.${signPayloadPart(payloadPart, secret)}`;
}

export type VerifyCmsSsoTokenResult =
  | { ok: true; payload: CmsSsoTokenPayload }
  | { ok: false; reason: string };

export type VerifyCmsSsoTokenArgs = {
  token: string;
  secret: string;
  nowMs?: number;
};

export function verifyCmsSsoToken(args: VerifyCmsSsoTokenArgs): VerifyCmsSsoTokenResult {
  const secret = args.secret.trim();
  if (!secret) {
    return { ok: false, reason: 'secret-missing' };
  }

  const token = args.token.trim();
  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) {
    return { ok: false, reason: 'format' };
  }

  const payloadPart = token.slice(0, dot);
  const signaturePart = token.slice(dot + 1);

  const expectedSig = signPayloadPart(payloadPart, secret);
  if (!safeEqualBase64Url(signaturePart, expectedSig)) {
    return { ok: false, reason: 'signature' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'payload' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, reason: 'payload' };
  }

  const record = parsed as Record<string, unknown>;
  const email =
    typeof record.email === 'string' ? normalizeCmsSsoEmail(record.email) : '';
  const exp = typeof record.exp === 'number' ? record.exp : NaN;
  const nonce = typeof record.nonce === 'string' ? record.nonce.trim() : '';

  if (!email || !EMAIL_PATTERN.test(email)) {
    return { ok: false, reason: 'email' };
  }
  if (!nonce) {
    return { ok: false, reason: 'nonce' };
  }
  if (!Number.isFinite(exp)) {
    return { ok: false, reason: 'exp' };
  }

  const nowSec = Math.floor((args.nowMs ?? Date.now()) / 1000);
  if (exp <= nowSec) {
    return { ok: false, reason: 'expired' };
  }
  if (exp - nowSec > FM_CMS_SSO_MAX_TTL_SEC) {
    return { ok: false, reason: 'ttl' };
  }
  if (exp > nowSec + FM_CMS_SSO_MAX_FUTURE_SKEW_SEC) {
    return { ok: false, reason: 'future' };
  }

  const iat = typeof record.iat === 'number' ? record.iat : undefined;
  const payload: CmsSsoTokenPayload = { email, exp, nonce };
  if (iat !== undefined) {
    payload.iat = iat;
  }

  return { ok: true, payload };
}