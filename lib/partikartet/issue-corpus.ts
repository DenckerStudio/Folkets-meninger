import 'server-only';

import type { PartikartetFilters } from '@/lib/partikartet/filters';
import type { PartikartetFilterOptions } from '@/lib/partikartet/types';
import { getServiceSupabase } from '@/lib/supabase';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { VALGOMAT_PUBLIC_DECK_ISSUE_IDS } from '@/lib/valgomat/public-deck';
import { isValgomatPartyVoteIssueId, normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';

export const PARTIKARTET_MAX_ISSUES = 48;
export const PARTIKARTET_FILTER_META_LIMIT = 320;

export type PartikartetIssueRef = {
  issueId: string;
  title: string;
  komiteNavn: string | null;
  sessionId: string | null;
  emneNavn: string | null;
};

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

function emneFromDetail(detail: StortingetSakDetail | null): string | null {
  const main = detail?.emne_liste?.find((e) => e?.navn?.trim()) ?? detail?.emne_liste?.[0];
  return main?.navn?.trim() ?? null;
}

function komiteFromDetail(detail: StortingetSakDetail | null): string | null {
  const komite = detail?.komite;
  if (typeof komite === 'string' && komite.trim()) return komite.trim();
  if (komite && typeof komite === 'object' && typeof komite.navn === 'string' && komite.navn.trim()) {
    return komite.navn.trim();
  }
  return null;
}

function sessionFromDetail(detail: StortingetSakDetail | null): string | null {
  const raw = detail?.sak_sesjon?.trim();
  return raw || null;
}

function issueMatchesFilters(
  ref: PartikartetIssueRef,
  filters: PartikartetFilters,
  twelveMonthsAgoMs: number,
  lastSyncedAtMs: number | null,
): boolean {
  if (filters.period === 'current_session' && filters.sessionId) {
    if (ref.sessionId && ref.sessionId !== filters.sessionId) return false;
  }
  if (filters.period === 'last_12_months') {
    const anchor = lastSyncedAtMs ?? Date.now();
    if (anchor < twelveMonthsAgoMs) return false;
  }
  if (filters.committee && ref.komiteNavn !== filters.committee) return false;
  if (filters.topic && ref.emneNavn !== filters.topic) return false;
  return true;
}

type DbIssueRow = {
  id: string;
  title?: string | null;
  detail_json?: StortingetSakDetail | null;
  last_synced_at?: string | null;
};

function mapDbRow(row: DbIssueRow): PartikartetIssueRef | null {
  const id = normalizeValgomatIssueId(String(row.id));
  if (!id || !isValgomatPartyVoteIssueId(id)) return null;
  const detail = row.detail_json ?? null;
  const titleRaw = row.title;
  const title =
    typeof titleRaw === 'string' && titleRaw.trim()
      ? titleRaw.trim()
      : detail?.tittel?.trim() || `Sak ${id}`;
  return {
    issueId: id,
    title,
    komiteNavn: komiteFromDetail(detail),
    sessionId: sessionFromDetail(detail),
    emneNavn: emneFromDetail(detail),
  };
}

async function loadIssueRowsFromDb(limit: number): Promise<DbIssueRow[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  let query = service
    .from('stortinget_issues')
    .select('id, title, detail_json, last_synced_at')
    .eq('ferdigbehandlet', true)
    .order('last_synced_at', { ascending: false })
    .limit(limit);

  const { data, error } = await query;
  if (error || !data?.length) return [];
  return data as DbIssueRow[];
}

function curatedFallback(): PartikartetIssueRef[] {
  return VALGOMAT_PUBLIC_DECK_ISSUE_IDS.map((id) => normalizeValgomatIssueId(id))
    .filter((id): id is string => Boolean(id && isValgomatPartyVoteIssueId(id)))
    .map((issueId) => ({
      issueId,
      title: `Sak ${issueId}`,
      komiteNavn: null,
      sessionId: STORTINGET_ACTIVE_SESSION_ID,
      emneNavn: null,
    }));
}

export async function loadPartikartetIssueCorpus(
  filters: PartikartetFilters,
  maxIssues = PARTIKARTET_MAX_ISSUES,
): Promise<PartikartetIssueRef[]> {
  const twelveMonthsAgoMs = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const rows = await loadIssueRowsFromDb(Math.max(maxIssues * 4, 120));

  const mapped: Array<{ ref: PartikartetIssueRef; lastSyncedMs: number | null }> = [];
  for (const row of rows) {
    const ref = mapDbRow(row);
    if (!ref) continue;
    const syncedRaw = row.last_synced_at;
    const lastSyncedMs = syncedRaw ? Date.parse(syncedRaw) : null;
    if (!issueMatchesFilters(ref, filters, twelveMonthsAgoMs, lastSyncedMs)) continue;
    mapped.push({ ref, lastSyncedMs });
  }

  const byId = new Map<string, PartikartetIssueRef>();
  for (const entry of mapped) {
    byId.set(entry.ref.issueId, entry.ref);
  }

  if (byId.size < 6) {
    for (const fallback of curatedFallback()) {
      if (!issueMatchesFilters(fallback, filters, twelveMonthsAgoMs, Date.now())) continue;
      if (!byId.has(fallback.issueId)) byId.set(fallback.issueId, fallback);
    }
  }

  return [...byId.values()].slice(0, maxIssues);
}

export async function loadPartikartetFilterOptions(): Promise<PartikartetFilterOptions> {
  const rows = await loadIssueRowsFromDb(PARTIKARTET_FILTER_META_LIMIT);
  const sessions = new Set<string>();
  const committees = new Set<string>();
  const topics = new Set<string>();

  for (const row of rows) {
    const ref = mapDbRow(row);
    if (!ref) continue;
    if (ref.sessionId) sessions.add(ref.sessionId);
    if (ref.komiteNavn) committees.add(ref.komiteNavn);
    if (ref.emneNavn) topics.add(ref.emneNavn);
  }

  const sortNb = (a: string, b: string) => a.localeCompare(b, 'no');
  return {
    sessions: [...sessions].sort(sortNb),
    committees: [...committees].sort(sortNb),
    topics: [...topics].sort(sortNb),
  };
}