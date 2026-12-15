import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import type { StanceHistoryItem } from '@/lib/stances/types';
import {
  buildStanceIssueUpdates,
  type StanceIssueUpdatesByIssueId,
} from '@/lib/stances/issue-updates';
import { loadStortingetHearingsForSakFromDb } from '@/lib/stortinget-hearing-db';
import type { StortingetSakDetail } from '@/lib/stortinget';
import type { StortingetHoring } from '@/lib/stortinget-horinger';
import { fetchSakVoteringer } from '@/lib/stortinget-voteringer';
import { getUserStanceHistory } from '@/lib/stances/service';

const MAX_ISSUES = 40;

type IssueRow = {
  id: string;
  detail_json: StortingetSakDetail | null;
};

async function loadIssueDetails(
  service: SupabaseClient,
  issueIds: string[],
): Promise<Map<string, StortingetSakDetail | null>> {
  const map = new Map<string, StortingetSakDetail | null>();
  if (issueIds.length === 0) return map;

  const { data, error } = await service
    .from('stortinget_issues')
    .select('id, detail_json')
    .in('id', issueIds);

  if (error) {
    console.warn('[stance-issue-updates] stortinget_issues read failed', error.message);
    for (const id of issueIds) map.set(id, null);
    return map;
  }

  const rows = (data ?? []) as IssueRow[];
  for (const id of issueIds) map.set(id, null);
  for (const row of rows) {
    const detail =
      row.detail_json && typeof row.detail_json === 'object' ? row.detail_json : null;
    map.set(row.id, detail);
  }
  return map;
}

async function loadHearingsForIssue(issueId: string): Promise<StortingetHoring[]> {
  const fromDb = await loadStortingetHearingsForSakFromDb(issueId);
  return fromDb ?? [];
}

export async function loadStanceIssueUpdatesForUser(
  service: SupabaseClient,
  userId: string,
): Promise<StanceIssueUpdatesByIssueId> {
  const history = await getUserStanceHistory(service, userId);
  const items = history.slice(0, MAX_ISSUES);
  if (items.length === 0) return {};

  const issueIds = [...new Set(items.map((row) => row.stortinget_issue_id))];
  const details = await loadIssueDetails(service, issueIds);

  const [hearingsByIssue, voteringerByIssue] = await Promise.all([
    Promise.all(
      issueIds.map(async (issueId) => [issueId, await loadHearingsForIssue(issueId)] as const),
    ),
    Promise.all(issueIds.map(async (issueId) => [issueId, await fetchSakVoteringer(issueId)] as const)),
  ]);

  const hearingsMap = new Map(hearingsByIssue);
  const voteringMap = new Map(voteringerByIssue);

  const updates: StanceIssueUpdatesByIssueId = {};
  for (const item of items) {
    const events = buildStanceIssueUpdates({
      issueId: item.stortinget_issue_id,
      stanceUpdatedAt: item.updated_at,
      detail: details.get(item.stortinget_issue_id) ?? null,
      hearings: hearingsMap.get(item.stortinget_issue_id) ?? [],
      voteringer: voteringMap.get(item.stortinget_issue_id) ?? [],
    });
    updates[item.stortinget_issue_id] = events;
  }

  return updates;
}