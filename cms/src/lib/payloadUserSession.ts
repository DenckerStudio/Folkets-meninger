import type { CollectionConfig, Payload, PayloadRequest, TypedUser } from 'payload';
import { randomUUID } from 'node:crypto';

type UserSession = {
  id: string;
  createdAt: Date;
  expiresAt: Date;
};

function removeExpiredSessions(sessions: UserSession[]): UserSession[] {
  const now = new Date();
  return sessions.filter(({ expiresAt }) => {
    const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
    return expiry > now;
  });
}

/** Mirrors Payload `addSessionToUser` for SSO (not exported from the public API). */
export async function addPayloadSessionToUser(args: {
  collectionConfig: CollectionConfig;
  payload: Payload;
  req: PayloadRequest;
  user: TypedUser;
}): Promise<{ sid?: string }> {
  let sid: string | undefined;
  const auth = args.collectionConfig.auth;
  if (!auth || typeof auth !== 'object' || !auth.useSessions) {
    return { sid };
  }

  sid = randomUUID();
  const now = new Date();
  const tokenExpInMs = (auth.tokenExpiration ?? 7200) * 1000;
  const expiresAt = new Date(now.getTime() + tokenExpInMs);
  const session: UserSession = {
    id: sid,
    createdAt: now,
    expiresAt,
  };

  const user = args.user;
  const existing = (user.sessions ?? []) as UserSession[];
  if (!existing.length) {
    user.sessions = [session] as never;
  } else {
    user.sessions = [...removeExpiredSessions(existing), session] as never;
  }

  user.updatedAt = null as never;

  await args.payload.db.updateOne({
    id: user.id,
    collection: args.collectionConfig.slug,
    data: user,
    req: args.req,
    returning: false,
  });

  user.collection = args.collectionConfig.slug;
  user._strategy = 'local-jwt';

  return { sid };
}