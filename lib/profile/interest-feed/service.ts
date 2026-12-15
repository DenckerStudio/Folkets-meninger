import { DEBATE_SUMMARY_SOURCE_LABEL } from '@/lib/research/debate-summaries/constants';
import {
  hasInterestSelections,
  isDebateSourceLabel,
  selectInterestFeedIssues,
} from '@/lib/profile/interest-feed/select';
import type {
  InterestFeedIssueRow,
  InterestFeedPayload,
} from '@/lib/profile/interest-feed/types';
import type { SupabaseClient } from '@supabase/supabase-js';

const ISSUE_SELECT =
  'id, title, summary, category, ai_labels, first_seen_at, last_updated_at, status, ferdigbehandlet';

const CANDIDATE_LIMIT = 80;
const ACTIVITY_LOOKBACK_MS = 14 * 24 * 60 * 60 * 1000;
const ACTIVITY_ROW_LIMIT = 500;

type DbIssueRow = {
  id: string;
  title: string | null;
  summary: string | null;
  category: string | null;
  ai_labels: string[] | null;
  first_seen_at: string | null;
  last_updated_at: string | null;
  status: string | null;
  ferdigbehandlet: boolean | null;
};

function mapIssueRow(row: DbIssueRow): InterestFeedIssueRow {
  return {
    id: String(row.id),
    title: String(row.title ?? '').trim(),
    category: row.category ? String(row.category) : null,
    aiLabels: Array.isArray(row.ai_labels) ? row.ai_labels.map(String) : [],
    firstSeenAt: row.first_seen_at,
    lastUpdatedAt: row.last_updated_at,
    status: row.status,
    ferdigbehandlet: row.ferdigbehandlet,
    summary: row.summary ? String(row.summary) : null,
  };
}

function mergeIssues(rows: DbIssueRow[]): InterestFeedIssueRow[] {
  const byId = new Map<string, InterestFeedIssueRow>();
  for (const row of rows) {
    byId.set(String(row.id), mapIssueRow(row));
  }
  return [...byId.values()];
}

async function loadUserInterestTokens(
  service: SupabaseClient,
  userId: string,
): Promise<{ categories: string[]; labels: string[] }> {
  const [catRes, labelRes] = await Promise.all([
    service
      .from('notification_category_subscriptions')
      .select('category')
      .eq('user_id', userId)
      .order('category', { ascending: true }),
    service
      .from('notification_label_subscriptions')
      .select('label')
      .eq('user_id', userId)
      .order('label', { ascending: true }),
  ]);

  const categories = (catRes.data ?? []).map((row) => String(row.category));
  const labels = (labelRes.data ?? []).map((row) => String(row.label));
  return { categories, labels };
}

async function loadIssuesByCategory(
  service: SupabaseClient,
  categories: string[],
): Promise<DbIssueRow[]> {
  const { data, error } = await service
    .from('stortinget_issues')
    .select(ISSUE_SELECT)
    .in('category', categories)
    .order('last_updated_at', { ascending: false, nullsFirst: false })
    .limit(CANDIDATE_LIMIT);

  if (error) {
    console.error('[interest-feed] category query', error.message);
    return [];
  }
  return (data ?? []) as DbIssueRow[];
}

async function loadIssuesByLabel(service: SupabaseClient, label: string): Promise<DbIssueRow[]> {
  const { data, error } = await service
    .from('stortinget_issues')
    .select(ISSUE_SELECT)
    .contains('ai_labels', [label])
    .order('last_updated_at', { ascending: false, nullsFirst: false })
    .limit(CANDIDATE_LIMIT);

  if (error) {
    console.error('[interest-feed] label query', error.message);
    return [];
  }
  return (data ?? []) as DbIssueRow[];
}

async function loadCandidateIssues(
  service: SupabaseClient,
  categories: string[],
  labels: string[],
): Promise<InterestFeedIssueRow[]> {
  const queries: Promise<DbIssueRow[]>[] = [];

  if (categories.length > 0) {
    queries.push(loadIssuesByCategory(service, categories));
  }

  for (const label of labels) {
    queries.push(loadIssuesByLabel(service, label));
  }

  if (queries.length === 0) {
    return [];
  }

  const chunks = await Promise.all(queries);
  return mergeIssues(chunks.flat());
}

function bumpActivity(
  map: Record<string, string>,
  issueId: string,
  iso: string | null | undefined,
) {
  if (!iso) return;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return;
  const prev = map[issueId];
  if (!prev || ts > Date.parse(prev)) {
    map[issueId] = iso;
  }
}

async function loadAppActivityByIssue(
  service: SupabaseClient,
  issueIds: string[],
): Promise<Record<string, string>> {
  if (issueIds.length === 0) return {};

  const since = new Date(Date.now() - ACTIVITY_LOOKBACK_MS).toISOString();
  const activity: Record<string, string> = {};

  const [stances, opinions, votes] = await Promise.all([
    service
      .from('issue_stances')
      .select('stortinget_issue_id, updated_at')
      .in('stortinget_issue_id', issueIds)
      .gte('updated_at', since)
      .order('updated_at', { ascending: false })
      .limit(ACTIVITY_ROW_LIMIT),
    service
      .from('citizen_opinions')
      .select('stortinget_issue_id, created_at')
      .in('stortinget_issue_id', issueIds)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(ACTIVITY_ROW_LIMIT),
    service
      .from('citizen_votes')
      .select('stortinget_issue_id, created_at')
      .in('stortinget_issue_id', issueIds)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(ACTIVITY_ROW_LIMIT),
  ]);

  for (const row of stances.data ?? []) {
    bumpActivity(activity, String(row.stortinget_issue_id), row.updated_at as string);
  }
  for (const row of opinions.data ?? []) {
    bumpActivity(activity, String(row.stortinget_issue_id), row.created_at as string);
  }
  for (const row of votes.data ?? []) {
    bumpActivity(activity, String(row.stortinget_issue_id), row.created_at as string);
  }

  return activity;
}

async function loadDebateTitlesByIssue(
  service: SupabaseClient,
  issueIds: string[],
): Promise<Record<string, string>> {
  if (issueIds.length === 0) return {};

  const { data, error } = await service
    .from('citizen_opinions')
    .select('stortinget_issue_id, title, source_label, created_at')
    .eq('author_kind', 'system')
    .in('stortinget_issue_id', issueIds)
    .order('created_at', { ascending: false })
    .limit(ACTIVITY_ROW_LIMIT);

  if (error) {
    console.error('[interest-feed] debate opinions', error.message);
    return {};
  }

  const titles: Record<string, string> = {};
  for (const row of data ?? []) {
    const issueId = String(row.stortinget_issue_id);
    if (titles[issueId]) continue;
    if (!isDebateSourceLabel(row.source_label as string | null)) continue;
    const title = String(row.title ?? '').trim();
    if (title.length > 0) {
      titles[issueId] = title;
    }
  }

  return titles;
}

export async function loadInterestFeedForUser(
  service: SupabaseClient,
  userId: string,
): Promise<InterestFeedPayload> {
  const { categories, labels } = await loadUserInterestTokens(service, userId);
  const hasInterests = hasInterestSelections(categories, labels);

  if (!hasInterests) {
    return { hasInterests: false, newItems: [], discussedItems: [] };
  }

  const issues = await loadCandidateIssues(service, categories, labels);
  if (issues.length === 0) {
    return { hasInterests: true, newItems: [], discussedItems: [] };
  }

  const issueIds = issues.map((issue) => issue.id);
  const [activityAtByIssueId, debateTitleByIssueId] = await Promise.all([
    loadAppActivityByIssue(service, issueIds),
    loadDebateTitlesByIssue(service, issueIds),
  ]);

  const { newItems, discussedItems } = selectInterestFeedIssues({
    issues,
    categories,
    labels,
    activityAtByIssueId,
    debateTitleByIssueId,
  });

  return {
    hasInterests: true,
    newItems,
    discussedItems,
  };
}