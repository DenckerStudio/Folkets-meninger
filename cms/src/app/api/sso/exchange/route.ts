import { getPayload } from 'payload';
import config from '@payload-config';
import { getGlobalSsoNonceCache } from '@/lib/ssoNonceCache';
import { resolveCmsServerUrl } from '@/lib/serverOrigins';
import {
  cmsSsoExchangeFailureLoginUrl,
  handleCmsSsoExchange,
  issuePayloadAuthCookieForUser,
  ssoExchangeToResponse,
} from '@/lib/ssoExchange';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const next = url.searchParams.get('next');
  const publicServerUrl = resolveCmsServerUrl();

  const payload = await getPayload({ config });
  const usersCollection = payload.collections.users;

  const result = await handleCmsSsoExchange({
    token,
    secret: process.env.FM_CMS_SSO_SECRET,
    nonceCache: getGlobalSsoNonceCache(),
    publicServerUrl,
    next,
    findUserByEmail: async (email) => {
      const docs = await payload.find({
        collection: 'users',
        limit: 1,
        overrideAccess: true,
        where: { email: { equals: email } },
      });
      const doc = docs.docs[0];
      if (!doc) return null;
      const row = doc as {
        id: string | number;
        email?: string;
        role?: string;
        name?: string | null;
        createdAt?: string;
        sessions?: unknown;
      };
      return {
        id: row.id,
        email: typeof row.email === 'string' && row.email.trim() ? row.email : email,
        role: row.role,
        name: row.name ?? null,
        createdAt: row.createdAt ?? null,
        sessions: row.sessions,
      };
    },
    issueAuthCookie: async (user, email) =>
      issuePayloadAuthCookieForUser({
        payload,
        userCollection: usersCollection,
        user,
        email,
      }),
  });

  return ssoExchangeToResponse(result, {
    failureLoginUrl: cmsSsoExchangeFailureLoginUrl(publicServerUrl),
  });
}