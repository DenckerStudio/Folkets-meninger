import 'server-only';

import type { PartikartetFilters } from '@/lib/partikartet/filters';
import type { PartikartetFilterOptions } from '@/lib/partikartet/types';
import {
  issueActivityAnchorMs,
  issueLikelyHasPartyVote,
  issueMatchesFilters,
  mapDetailToIssueRefCore,
  type PartikartetIssueRefCore,
} from '@/lib/partikartet/issue-corpus-core';
import { getServiceSupabase } from '@/lib/supabase';
import { STORTINGET_ACTIVE_SESSION_ID } from '@/lib/stortinget-config';
import type { StortingetSakDetail } from '@/lib/stortinget';
import { VALGOMAT_PUBLIC_DECK_ISSUE_IDS } from '@/lib/valgomat/public-deck';
import { isValgomatPartyVoteIssueId, normalizeValgomatIssueId } from '@/lib/valgomat/issue-id';

export const PARTIKARTET_MAX_ISSUES = 48;
export const PARTIKARTET_FILTER_META_LIMIT = 320;

export type PartikartetIssueRef = PartikartetIssueRefCore;

export type PartikartetIssueCorpusLoad = {
  issues: PartikartetIssueRef[];
  issuesWithVoteSignal: number;
};

function hasServiceSupabase(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

type DbIssueRow = {
  id: string;
  title?: string | null;
  detail_json?: StortingetSakDetail | null;
  last_synced_at?: string | null;
};

function mapDbRow(row: DbIssueRow, nowMs: number): { ref: PartikartetIssueRef; activityAnchorMs: number | null } | null {
  const id = normalizeValgomatIssueId(String(row.id));
  if (!id || !isValgomatPartyVoteIssueId(id)) return null;
  const detail = row.detail_json ?? null;
  const titleRaw = row.title;
  const title =
    typeof titleRaw === 'string' && titleRaw.trim()
      ? titleRaw.trim()
      : detail?.tittel?.trim() || `Sak ${id}`;
  const syncedRaw = row.last_synced_at;
  const lastSyncedMs = syncedRaw ? Date.parse(syncedRaw) : null;
  const ref = mapDetailToIssueRefCore(id, title, detail);
  const activityAnchorMs = issueActivityAnchorMs(detail, lastSyncedMs, nowMs);
  return { ref, activityAnchorMs };
}

async function loadIssueRowsFromDb(limit: number): Promise<DbIssueRow[]> {
  if (!hasServiceSupabase()) return [];

  const service = getServiceSupabase();
  const query = service
    .from('stortinget_issues')
    .select('id, title, detail_json, last_synced_at')
    .eq('ferdigbehandlet', true)
    .order('last_synced_at', { ascending: false })
    .limit(limit);

  const { data, error } = await query;
  if (error || !data?.length) return [];
  return data as DbIssueRow[];
}

function curatedFallbackRefs(): PartikartetIssueRef[] {
  return VALGOMAT_PUBLIC_DECK_ISSUE_IDS.map((id) => normalizeValgomatIssueId(id))
    .filter((id): id is string => Boolean(id && isValgomatPartyVoteIssueId(id)))
    .map((issueId) => ({
      issueId,
      title: `Sak ${issueId}`,
      komiteNavn: null,
      sessionId: STORTINGET_ACTIVE_SESSION_ID,
      topicNavnListe: [],
    }));
}

function dbFetchLimit(filters: PartikartetFilters, maxIssues: number): number {
  if (filters.committee || filters.topic) return PARTIKARTET_FILTER_META_LIMIT;
  return Math.max(maxIssues * 4, 120);
}

function matchesWithAnchor(
  ref: PartikartetIssueRef,
  filters: PartikartetFilters,
  twelveMonthsAgoMs: number,
  nowMs: number,
  activityAnchorMs: number | null,
): boolean {
  return issueMatchesFilters(ref, filters, {
    twelveMonthsAgoMs,
    nowMs,
    activityAnchorMs,
  });
}

export async function loadPartikartetIssueCorpus(
  filters: PartikartetFilters,
  maxIssues = PARTIKARTET_MAX_ISSUES,
): Promise<PartikartetIssueCorpusLoad> {
  const nowMs = Date.now();
  const twelveMonthsAgoMs = nowMs - 365 * 24 * 60 * 60 * 1000;
  const rows = await loadIssueRowsFromDb(dbFetchLimit(filters, maxIssues));

  const detailById = new Map<string, StortingetSakDetail | null>();
  const lastSyncedById = new Map<string, number | null>();
  const scored: Array<{ ref: PartikartetIssueRef; activityAnchorMs: number | null }> = [];

  for (const row of rows) {
    const mapped = mapDbRow(row, nowMs);
    if (!mapped) continue;
    const syncedRaw = row.last_synced_at;
    const lastSyncedMs = syncedRaw ? Date.parse(syncedRaw) : null;
    detailById.set(mapped.ref.issueId, row.detail_json ?? null);
    lastSyncedById.set(mapped.ref.issueId, lastSyncedMs);
    if (!matchesWithAnchor(mapped.ref, filters, twelveMonthsAgoMs, nowMs, mapped.activityAnchorMs)) {
      continue;
    }
    scored.push(mapped);
  }

  scored.sort((a, b) => (b.activityAnchorMs ?? 0) - (a.activityAnchorMs ?? 0));

  const titleById = new Map(scored.map((entry) => [entry.ref.issueId, entry.ref.title] as const));
  const byId = new Map<string, PartikartetIssueRef>();

  for (const fallback of curatedFallbackRefs()) {
    const detail = detailById.get(fallback.issueId) ?? null;
    const title = titleById.get(fallback.issueId) ?? fallback.title;
    const enriched =
      detail != null ? mapDetailToIssueRefCore(fallback.issueId, title, detail) : { ...fallback, title };
    const anchor = issueActivityAnchorMs(detail, lastSyncedById.get(fallback.issueId) ?? null, nowMs);
    if (!matchesWithAnchor(enriched, filters, twelveMonthsAgoMs, nowMs, anchor)) continue;
    byId.set(enriched.issueId, enriched);
  }

  for (const entry of scored) {
    if (!byId.has(entry.ref.issueId)) byId.set(entry.ref.issueId, entry.ref);
  }

  const merged = [...byId.values()];
  merged.sort((a, b) => {
    const detailA = detailById.get(a.issueId) ?? null;
    const detailB = detailById.get(b.issueId) ?? null;
    const voteSignalA = issueLikelyHasPartyVote(detailA, nowMs) ? 1 : 0;
    const voteSignalB = issueLikelyHasPartyVote(detailB, nowMs) ? 1 : 0;
    if (voteSignalB !== voteSignalA) return voteSignalB - voteSignalA;

    const anchorA =
      issueActivityAnchorMs(detailA, lastSyncedById.get(a.issueId) ?? null, nowMs) ?? 0;
    const anchorB =
      issueActivityAnchorMs(detailB, lastSyncedById.get(b.issueId) ?? null, nowMs) ?? 0;
    return anchorB - anchorA;
  });

  const sliced = merged.slice(0, maxIssues);
  let issuesWithVoteSignal = 0;
  for (const ref of sliced) {
    if (issueLikelyHasPartyVote(detailById.get(ref.issueId) ?? null, nowMs)) {
      issuesWithVoteSignal += 1;
    }
  }

  return { issues: sliced, issuesWithVoteSignal };
}

export async function loadPartikartetFilterOptions(): Promise<PartikartetFilterOptions> {
  const rows = await loadIssueRowsFromDb(PARTIKARTET_FILTER_META_LIMIT);
  const nowMs = Date.now();
  const sessions = new Set<string>();
  const committees = new Set<string>();
  const topics = new Set<string>();

  for (const row of rows) {
    const mapped = mapDbRow(row, nowMs);
    if (!mapped) continue;
    const { ref } = mapped;
    if (ref.sessionId) sessions.add(ref.sessionId);
    if (ref.komiteNavn) committees.add(ref.komiteNavn);
    for (const topic of ref.topicNavnListe) {
      topics.add(topic);
    }
  }

  const sortNb = (a: string, b: string) => a.localeCompare(b, 'no');
  return {
    sessions: [...sessions].sort(sortNb),
    committees: [...committees].sort(sortNb),
    topics: [...topics].sort(sortNb),
  };
}