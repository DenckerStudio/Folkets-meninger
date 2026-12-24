import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';

export type PartikartetPeriod = 'current_session' | 'last_12_months' | 'all';

export type PartikartetFilters = {
  period: PartikartetPeriod;
  sessionId: string | null;
  committee: string | null;
  topic: string | null;
};

export const PARTIKARTET_METHODOLOGY_NB =
  'Vi teller bare hovedvoteringer der begge partier har en felles partilinje (for eller mot). ' +
  'Voteringer der minst ett parti mangler stemmer telles ikke med.';

export function defaultPartikartetFilters(): PartikartetFilters {
  return {
    period: 'current_session',
    sessionId: STORTINGET_ACTIVE_SESSION_ID,
    committee: null,
    topic: null,
  };
}

export function filtersCacheKey(filters: PartikartetFilters): string {
  return [
    filters.period,
    filters.sessionId ?? '',
    filters.committee ?? '',
    filters.topic ?? '',
  ].join('|');
}

export function parsePartikartetPeriod(raw: string | null): PartikartetPeriod {
  if (raw === 'last_12_months' || raw === 'all') return raw;
  return 'current_session';
}

export function parsePartikartetSearchParams(searchParams: URLSearchParams): {
  filters: PartikartetFilters;
  focusPartyId: string | null;
  pairPartyA: string | null;
  pairPartyB: string | null;
} {
  const period = parsePartikartetPeriod(searchParams.get('period'));
  const sessionRaw = searchParams.get('session')?.trim();
  const committee = searchParams.get('committee')?.trim() || null;
  const topic = searchParams.get('topic')?.trim() || null;
  const focusPartyId = searchParams.get('parti')?.trim() || null;

  const pairA = searchParams.get('pairA')?.trim() || null;
  const pairB = searchParams.get('pairB')?.trim() || null;

  let sessionId: string | null = null;
  if (period === 'current_session') {
    sessionId = sessionRaw || STORTINGET_ACTIVE_SESSION_ID;
  } else if (sessionRaw) {
    sessionId = sessionRaw;
  }

  return {
    filters: { period, sessionId, committee, topic },
    focusPartyId,
    pairPartyA: pairA,
    pairPartyB: pairB,
  };
}

export function periodLabelNb(period: PartikartetPeriod): string {
  switch (period) {
    case 'current_session':
      return 'Gjeldende stortingsperiode';
    case 'last_12_months':
      return 'Siste 12 måneder';
    case 'all':
      return 'Alle tilgjengelige saker';
    default: {
      const _exhaustive: never = period;
      return _exhaustive;
    }
  }
}