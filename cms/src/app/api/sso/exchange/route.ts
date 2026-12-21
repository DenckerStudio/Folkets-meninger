import { getPayload } from 'payload';
import config from '@payload-config';
import { getGlobalSsoNonceCache } from '@/lib/ssoNonceCache';
import {
  handleCmsSsoExchange,
  issuePayloadAuthCookieForUser,
  ssoExchangeToResponse,
} from '@/lib/ssoExchange';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');

  const payload = await getPayload({ config });
  const usersCollection = payload.collections.users;

  const result = await handleCmsSsoExchange({
    token,
    secret: process.env.FM_CMS_SSO_SECRET,
    nonceCache: getGlobalSsoNonceCache(),
    findUserByEmail: async (email) => {
      const docs = await payload.find({
        collection: 'users',
        limit: 1,
        overrideAccess: true,
        where: { email: { equals: email } },
      });
      const doc = docs.docs[0];
      return doc ? (doc as { id: string | number; email?: string; role?: string }) : null;
    },
    issueAuthCookie: async (user, email) =>
      issuePayloadAuthCookieForUser({
        payload,
        userCollection: usersCollection,
        user,
        email,
      }),
  });

  return ssoExchangeToResponse(result);
}