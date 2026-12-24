import type { StortingetSakDetail } from '@/lib/stortinget';
import { getLastPastVoteEventDate } from '@/lib/sak-voting-window';
import type { PartikartetFilters } from '@/lib/partikartet/filters';
import { parseStortingetDotNetDateToTimestamptz } from '@/lib/stortinget-utils';

export type PartikartetIssueRefCore = {
  issueId: string;
  title: string;
  komiteNavn: string | null;
  sessionId: string | null;
  /** Hovedemne-navn fra Stortinget (`er_hovedemne`), ellers alle emner i listen. */
  topicNavnListe: string[];
};

type EmneEntry = {
  navn?: string;
  er_hovedemne?: boolean;
};

export function sameTopicLabel(a: string, b: string): boolean {
  return a.localeCompare(b, 'nb', { sensitivity: 'base' }) === 0;
}

function cleanNavn(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

function uniqueTopicNavn(names: string[]): string[] {
  const out: string[] = [];
  for (const name of names) {
    const navn = cleanNavn(name);
    if (!navn) continue;
    if (out.some((existing) => sameTopicLabel(existing, navn))) continue;
    out.push(navn);
  }
  return out;
}

export function topicNavnListeFromDetail(detail: StortingetSakDetail | null): string[] {
  const liste = (detail?.emne_liste ?? []) as EmneEntry[];
  const hovedemner = uniqueTopicNavn(
    liste.filter((e) => e.er_hovedemne).map((e) => cleanNavn(e.navn) ?? ''),
  );
  if (hovedemner.length > 0) return hovedemner;
  return uniqueTopicNavn(liste.map((e) => cleanNavn(e.navn) ?? ''));
}

export function komiteFromDetail(detail: StortingetSakDetail | null): string | null {
  const komite = detail?.komite;
  if (typeof komite === 'string' && komite.trim()) return komite.trim();
  if (komite && typeof komite === 'object' && typeof komite.navn === 'string' && komite.navn.trim()) {
    return komite.navn.trim();
  }
  return null;
}

export function sessionFromDetail(detail: StortingetSakDetail | null): string | null {
  const raw = detail?.sak_sesjon?.trim();
  return raw || null;
}

function parseDetailAnchorMs(detail: StortingetSakDetail | null, nowMs: number): number | null {
  const voteDate = getLastPastVoteEventDate(detail, nowMs);
  if (voteDate) return voteDate.getTime();
  const sist = detail?.sist_oppdatert_dato;
  if (typeof sist === 'string' && sist.trim()) {
    const iso = parseStortingetDotNetDateToTimestamptz(sist);
    if (iso) {
      const ms = Date.parse(iso);
      if (!Number.isNaN(ms)) return ms;
    }
  }
  return null;
}

/** Dato som brukes for «siste 12 måneder» — voteringsdato, Stortingets oppdatering, deretter sync. */
export function issueActivityAnchorMs(
  detail: StortingetSakDetail | null,
  lastSyncedAtMs: number | null,
  nowMs: number,
): number | null {
  return parseDetailAnchorMs(detail, nowMs) ?? lastSyncedAtMs ?? null;
}

/** Sak har sannsynlig hovedvotering i Stortinget (VEDTAK/VOT i saksgang). */
export function issueLikelyHasPartyVote(
  detail: StortingetSakDetail | null,
  nowMs: number = Date.now(),
): boolean {
  return getLastPastVoteEventDate(detail, nowMs) != null;
}

export function issueMatchesTopic(ref: Pick<PartikartetIssueRefCore, 'topicNavnListe'>, topic: string | null): boolean {
  if (!topic) return true;
  return ref.topicNavnListe.some((navn) => sameTopicLabel(navn, topic));
}

export function issueMatchesFilters(
  ref: PartikartetIssueRefCore,
  filters: PartikartetFilters,
  options: {
    twelveMonthsAgoMs: number;
    nowMs: number;
    activityAnchorMs: number | null;
  },
): boolean {
  if (filters.period === 'current_session' && filters.sessionId) {
    if (ref.sessionId && ref.sessionId !== filters.sessionId) return false;
  }
  if (filters.period === 'last_12_months') {
    const anchor = options.activityAnchorMs;
    if (anchor == null || anchor < options.twelveMonthsAgoMs) return false;
  }
  if (filters.committee && ref.komiteNavn !== filters.committee) return false;
  if (!issueMatchesTopic(ref, filters.topic)) return false;
  return true;
}

export function mapDetailToIssueRefCore(
  issueId: string,
  title: string,
  detail: StortingetSakDetail | null,
): PartikartetIssueRefCore {
  return {
    issueId,
    title,
    komiteNavn: komiteFromDetail(detail),
    sessionId: sessionFromDetail(detail),
    topicNavnListe: topicNavnListeFromDetail(detail),
  };
}