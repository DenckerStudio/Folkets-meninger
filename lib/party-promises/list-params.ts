import {
  PARTY_PROMISE_DEFAULT_PERIOD,
  PARTY_PROMISE_LIST_DEFAULT_LIMIT,
  PARTY_PROMISE_LIST_MAX_LIMIT,
} from '@/lib/party-promises/constants';

export function parsePartyPromiseListLimit(
  raw: string | null,
): { ok: true; limit: number } | { ok: false; error: string } {
  if (raw === null || raw.trim() === '') {
    return { ok: true, limit: PARTY_PROMISE_LIST_DEFAULT_LIMIT };
  }
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) {
    return { ok: false, error: 'limit må være et positivt heltall' };
  }
  if (n > PARTY_PROMISE_LIST_MAX_LIMIT) {
    return { ok: false, error: `limit kan ikke overstige ${PARTY_PROMISE_LIST_MAX_LIMIT}` };
  }
  return { ok: true, limit: n };
}

export function normalizePartyPromiseSearchQuery(raw: string | null): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return null;
  return trimmed.slice(0, 200);
}

export function normalizePartyPromisePartyCode(raw: string | null): string | null {
  const trimmed = raw?.trim() ?? '';
  return trimmed || null;
}

export function normalizePartyPromisePeriod(raw: string | null): string {
  const trimmed = raw?.trim() ?? '';
  return trimmed || PARTY_PROMISE_DEFAULT_PERIOD;
}

/** Escape `%` og `_` for PostgREST `ilike`. */
export function escapePostgrestIlikePattern(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}