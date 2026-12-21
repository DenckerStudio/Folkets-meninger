import { getServiceSupabase } from '@/lib/supabase';
import type { StanceIssueAggregate } from '@/lib/innsikt/stance-extremes';

export type PublicInsightWeeklyBucket = {
  weekKey: string;
  weekStart: string;
  stances: number | null;
  pollVotes: number | null;
};

export type PublicInsightKeyCounts = {
  stanceEngagedTotal: number;
  pollVotesTotal: number;
  openPolls: number;
  activeTopics: number;
};

export type PublicInsightCategoryLeader = StanceIssueAggregate & {
  category: string;
};

export type PublicInsightFolkMenerPoll = {
  pollId: string;
  title: string;
  issueId: string | null;
};

export type PublicInsightSummary = {
  generatedAt: string;
  keyCounts: PublicInsightKeyCounts;
  weeklyActivity: PublicInsightWeeklyBucket[];
  mostSplitIssues: StanceIssueAggregate[];
  mostConsensusIssues: Array<
    StanceIssueAggregate & { dominancePercent: number; leading: 'enig' | 'uenig' }
  >;
  topIssuePerCategory: PublicInsightCategoryLeader[];
  folkMenerNow: {
    stanceIssues: StanceIssueAggregate[];
    openPolls: PublicInsightFolkMenerPoll[];
  };
  alignmentIssueIds: string[];
};

function asCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function parseStanceIssue(row: unknown): StanceIssueAggregate | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const issueId = typeof r.issue_id === 'string' ? r.issue_id : null;
  if (!issueId) return null;
  return {
    issueId,
    title: typeof r.title === 'string' ? r.title : `Sak ${issueId}`,
    enig: asCount(r.enig),
    uenig: asCount(r.uenig),
    engaged: asCount(r.engaged),
  };
}

export function parsePublicInsightSummary(data: unknown): PublicInsightSummary | null {
  if (!data || typeof data !== 'object') return null;
  const root = data as Record<string, unknown>;
  const generatedAt =
    typeof root.generated_at === 'string' ? root.generated_at : new Date().toISOString();
  const keyRaw = root.key_counts;
  const keyCounts: PublicInsightKeyCounts = {
    stanceEngagedTotal: asCount(
      keyRaw && typeof keyRaw === 'object' ? (keyRaw as Record<string, unknown>).stance_engaged_total : 0,
    ),
    pollVotesTotal: asCount(
      keyRaw && typeof keyRaw === 'object' ? (keyRaw as Record<string, unknown>).poll_votes_total : 0,
    ),
    openPolls: asCount(
      keyRaw && typeof keyRaw === 'object' ? (keyRaw as Record<string, unknown>).open_polls : 0,
    ),
    activeTopics: asCount(
      keyRaw && typeof keyRaw === 'object' ? (keyRaw as Record<string, unknown>).active_topics : 0,
    ),
  };

  const weeklyActivity: PublicInsightWeeklyBucket[] = Array.isArray(root.weekly_activity)
    ? root.weekly_activity
        .map((bucket) => {
          if (!bucket || typeof bucket !== 'object') return null;
          const b = bucket as Record<string, unknown>;
          const weekKey = typeof b.week_key === 'string' ? b.week_key : '';
          const weekStart = typeof b.week_start === 'string' ? b.week_start : '';
          const stances =
            b.stances === null || b.stances === undefined
              ? null
              : asCount(b.stances as number);
          const pollVotes =
            b.poll_votes === null || b.poll_votes === undefined
              ? null
              : asCount(b.poll_votes as number);
          if (!weekKey) return null;
          return { weekKey, weekStart, stances, pollVotes };
        })
        .filter((x): x is PublicInsightWeeklyBucket => x != null)
    : [];

  const mostSplitIssues = Array.isArray(root.most_split_issues)
    ? root.most_split_issues.map(parseStanceIssue).filter((x): x is StanceIssueAggregate => x != null)
    : [];

  const mostConsensusIssues = Array.isArray(root.most_consensus_issues)
    ? root.most_consensus_issues
        .map((row) => {
          const base = parseStanceIssue(row);
          if (!base || !row || typeof row !== 'object') return null;
          const r = row as Record<string, unknown>;
          const leading = r.leading === 'uenig' ? 'uenig' : 'enig';
          return {
            ...base,
            dominancePercent: asCount(r.dominance_percent),
            leading,
          };
        })
        .filter(
          (
            x,
          ): x is StanceIssueAggregate & { dominancePercent: number; leading: 'enig' | 'uenig' } =>
            x != null,
        )
    : [];

  const topIssuePerCategory: PublicInsightCategoryLeader[] = Array.isArray(root.top_issue_per_category)
    ? root.top_issue_per_category
        .map((row) => {
          const base = parseStanceIssue(row);
          if (!base || !row || typeof row !== 'object') return null;
          const category =
            typeof (row as Record<string, unknown>).category === 'string'
              ? (row as Record<string, unknown>).category
              : 'Annet';
          return { ...base, category };
        })
        .filter((x): x is PublicInsightCategoryLeader => x != null)
    : [];

  const folkRaw =
    root.folk_mener_now && typeof root.folk_mener_now === 'object'
      ? (root.folk_mener_now as Record<string, unknown>)
      : null;

  const stanceIssues = Array.isArray(folkRaw?.stance_issues)
    ? folkRaw.stance_issues.map(parseStanceIssue).filter((x): x is StanceIssueAggregate => x != null)
    : [];

  const openPolls: PublicInsightFolkMenerPoll[] = Array.isArray(folkRaw?.open_polls)
    ? folkRaw.open_polls
        .map((row) => {
          if (!row || typeof row !== 'object') return null;
          const r = row as Record<string, unknown>;
          const pollId = typeof r.poll_id === 'string' ? r.poll_id : null;
          if (!pollId) return null;
          return {
            pollId,
            title: typeof r.title === 'string' ? r.title : 'Avstemning',
            issueId: typeof r.issue_id === 'string' ? r.issue_id : null,
          };
        })
        .filter((x): x is PublicInsightFolkMenerPoll => x != null)
    : [];

  const alignmentIssueIds = Array.isArray(root.alignment_issue_ids)
    ? root.alignment_issue_ids.filter((id): id is string => typeof id === 'string')
    : [];

  return {
    generatedAt,
    keyCounts,
    weeklyActivity,
    mostSplitIssues,
    mostConsensusIssues,
    topIssuePerCategory,
    folkMenerNow: { stanceIssues, openPolls },
    alignmentIssueIds,
  };
}

export async function fetchPublicInsightSummary(): Promise<PublicInsightSummary | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const supabase = getServiceSupabase();
    const { data, error } = await supabase.rpc('get_public_insight_summary');
    if (error || !data) {
      if (error) {
        console.error('[innsikt] get_public_insight_summary:', error.message);
      }
      return null;
    }
    return parsePublicInsightSummary(data);
  } catch (error) {
    console.error('[innsikt] fetchPublicInsightSummary failed', error);
    return null;
  }
}