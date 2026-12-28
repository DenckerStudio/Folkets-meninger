import type { CollectionConfig, CollectionSlug, Payload, PayloadRequest, TypedUser } from 'payload';
import { randomUUID } from 'node:crypto';

type UserSession = {
  id: string;
  createdAt: Date;
  expiresAt: Date;
};

export type PayloadUserSessionPersistFields = {
  email: string;
  role: string;
  name?: string | null;
  createdAt?: string | Date | null;
};

function removeExpiredSessions(sessions: UserSession[]): UserSession[] {
  const now = new Date();
  return sessions.filter(({ expiresAt }) => {
    const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
    return expiry > now;
  });
}

function normalizeUserSessions(raw: unknown): UserSession[] {
  if (!Array.isArray(raw)) return [];
  const sessions: UserSession[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as { id?: unknown; createdAt?: unknown; expiresAt?: unknown };
    if (typeof row.id !== 'string') continue;
    const createdAt =
      row.createdAt instanceof Date ? row.createdAt : new Date(String(row.createdAt ?? ''));
    const expiresAt =
      row.expiresAt instanceof Date ? row.expiresAt : new Date(String(row.expiresAt ?? ''));
    if (Number.isNaN(createdAt.getTime()) || Number.isNaN(expiresAt.getTime())) continue;
    sessions.push({ id: row.id, createdAt, expiresAt });
  }
  return sessions;
}

/**
 * Minimal users update for Drizzle upsert — must include NOT NULL columns (`email`, `role`, …)
 * so `INSERT … ON CONFLICT` never writes NULL for `email`.
 */
export function buildPayloadUserSessionUpdatePayload(args: {
  sessions: UserSession[];
  persist: PayloadUserSessionPersistFields;
}): Record<string, unknown> {
  const email = args.persist.email.trim();
  if (!email) {
    throw new Error('SSO session update requires email');
  }
  const role = args.persist.role.trim();
  if (!role) {
    throw new Error('SSO session update requires role');
  }

  const data: Record<string, unknown> = {
    email,
    role,
    sessions: args.sessions,
  };

  if (args.persist.name !== undefined) {
    data.name = args.persist.name;
  }
  if (args.persist.createdAt != null && args.persist.createdAt !== '') {
    data.createdAt = args.persist.createdAt;
  }

  return data;
}

/** Mirrors Payload `addSessionToUser` for SSO (not exported from the public API). */
export async function addPayloadSessionToUser(args: {
  collectionConfig: CollectionConfig;
  payload: Payload;
  req: PayloadRequest;
  user: TypedUser;
  persist: PayloadUserSessionPersistFields;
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
  const existing = normalizeUserSessions(user.sessions);
  const nextSessions =
    existing.length === 0
      ? [session]
      : [...removeExpiredSessions(existing), session];

  user.sessions = nextSessions as never;

  const updateData = buildPayloadUserSessionUpdatePayload({
    sessions: nextSessions,
    persist: args.persist,
  });

  await args.payload.db.updateOne({
    id: user.id,
    collection: args.collectionConfig.slug as CollectionSlug,
    data: updateData,
    req: args.req,
    returning: false,
  });

  const authedUser = user as TypedUser & { _strategy?: string };
  authedUser.collection = args.collectionConfig.slug as TypedUser['collection'];
  authedUser._strategy = 'local-jwt';

  return { sid };
}