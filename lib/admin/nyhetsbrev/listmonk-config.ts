import {
  resolveListmonkApiBase,
  resolveListmonkAuthHeader,
} from '@/lib/admin/redaksjonell-kalender/channel-env';

/** Listmonk standardmal med {{ UnsubscribeURL }} — ikke endre uten koordinering med Listmonk. */
export const LISTMONK_NEWSLETTER_TEMPLATE_ID = 1;

export type ListmonkNewsletterListConfig =
  | { ok: true; listIds: number[]; fromEmail: string }
  | { ok: false; error: string; status: number };

export function resolveListmonkNewsletterListConfig(): ListmonkNewsletterListConfig {
  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    return { ok: false, error: 'Listmonk API er ikke konfigurert.', status: 503 };
  }

  const fromEnv = process.env.LISTMONK_NEWSLETTER_LIST_IDS?.trim();
  if (!fromEnv) {
    return {
      ok: false,
      error: 'LISTMONK_NEWSLETTER_LIST_IDS må settes (kommaseparerte liste-id-er).',
      status: 503,
    };
  }

  const listIds = fromEnv
    .split(',')
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((id) => Number.isFinite(id) && id > 0);

  if (listIds.length === 0) {
    return {
      ok: false,
      error: 'LISTMONK_NEWSLETTER_LIST_IDS inneholder ingen gyldige liste-id-er.',
      status: 503,
    };
  }

  const fromEmail = process.env.LISTMONK_FROM_EMAIL?.trim();
  if (!fromEmail) {
    return { ok: false, error: 'LISTMONK_FROM_EMAIL må settes for API-utkast.', status: 503 };
  }

  return { ok: true, listIds, fromEmail };
}

export function listmonkApiHeaders(auth: string): Record<string, string> {
  return {
    Authorization: auth,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

export function listmonkApiBaseOrThrow(): { base: string; auth: string } {
  const base = resolveListmonkApiBase();
  const auth = resolveListmonkAuthHeader();
  if (!base || !auth) {
    throw new Error('Listmonk API er ikke konfigurert.');
  }
  return { base: base.replace(/\/+$/, ''), auth };
}