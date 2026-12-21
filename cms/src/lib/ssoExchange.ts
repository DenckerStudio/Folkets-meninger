import type { Collection, Payload, TypedUser } from 'payload';
import {
  createLocalReq,
  generatePayloadCookie,
  getFieldsToSign,
  jwtSign,
} from 'payload';
import { addPayloadSessionToUser } from '@/lib/payloadUserSession';
import { verifyCmsSsoToken } from '@/lib/cmsSsoToken';
import type { SsoNonceCache } from '@/lib/ssoNonceCache';

export type CmsSsoUserDoc = {
  id: string | number;
  email?: string | null;
  role?: string | null;
  sessions?: unknown;
  collection?: string;
  updatedAt?: string | Date | null;
};

export type SsoExchangeSuccess = {
  ok: true;
  setCookie: string;
  location: string;
};

export type SsoExchangeFailure = {
  ok: false;
  status: number;
  message: string;
};

export type SsoExchangeResult = SsoExchangeSuccess | SsoExchangeFailure;

export async function issuePayloadAuthCookieForUser(args: {
  payload: Payload;
  userCollection: Collection;
  user: CmsSsoUserDoc;
  email: string;
}): Promise<string> {
  const { payload, userCollection, user, email } = args;
  const collectionConfig = userCollection.config;
  const authConfig = collectionConfig.auth;
  if (!authConfig) {
    throw new Error('users collection missing auth config');
  }

  const authUser = {
    ...user,
    collection: userCollection.config.slug,
  } as TypedUser;

  const req = await createLocalReq({ user: authUser }, payload);

  const fieldsToSignArgs: {
    collectionConfig: typeof collectionConfig;
    email: string;
    user: TypedUser;
    sid?: string;
  } = {
    collectionConfig,
    email,
    user: authUser,
  };

  const session = await addPayloadSessionToUser({
    collectionConfig,
    payload,
    req,
    user: authUser,
  });
  if (session.sid) {
    fieldsToSignArgs.sid = session.sid;
  }

  const fieldsToSign = getFieldsToSign(fieldsToSignArgs);
  const { token } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: authConfig.tokenExpiration,
  });

  return generatePayloadCookie({
    collectionAuthConfig: authConfig,
    cookiePrefix: payload.config.cookiePrefix,
    token,
  });
}

export type HandleCmsSsoExchangeArgs = {
  token: string | null;
  secret: string | undefined;
  nonceCache: SsoNonceCache;
  nowMs?: number;
  findUserByEmail: (email: string) => Promise<CmsSsoUserDoc | null>;
  issueAuthCookie: (user: CmsSsoUserDoc, email: string) => Promise<string>;
};

export async function handleCmsSsoExchange(
  args: HandleCmsSsoExchangeArgs,
): Promise<SsoExchangeResult> {
  const secret = args.secret?.trim();
  if (!secret) {
    return { ok: false, status: 503, message: 'SSO er ikke konfigurert' };
  }

  const rawToken = args.token?.trim();
  if (!rawToken) {
    return { ok: false, status: 401, message: 'Ugyldig eller utløpt token' };
  }

  const verified = verifyCmsSsoToken({
    token: rawToken,
    secret,
    nowMs: args.nowMs,
  });
  if (!verified.ok) {
    return { ok: false, status: 401, message: 'Ugyldig eller utløpt token' };
  }

  if (!args.nonceCache.consume(verified.payload.nonce, verified.payload.exp)) {
    return { ok: false, status: 401, message: 'Token er allerede brukt' };
  }

  const user = await args.findUserByEmail(verified.payload.email);
  if (!user) {
    return { ok: false, status: 403, message: 'Ingen tilgang' };
  }
  if (user.role !== 'admin') {
    return { ok: false, status: 403, message: 'Ingen tilgang' };
  }

  const setCookie = await args.issueAuthCookie(user, verified.payload.email);
  return {
    ok: true,
    setCookie,
    location: '/admin',
  };
}

export function ssoExchangeToResponse(result: SsoExchangeResult): Response {
  if (!result.ok) {
    return new Response(result.message, {
      status: result.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: result.location,
      'Set-Cookie': result.setCookie,
      'Cache-Control': 'no-store',
    },
  });
}