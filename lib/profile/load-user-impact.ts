import 'server-only';

import { getParticipationTotalsBatch } from '@/lib/issue-participation-totals';
import { getServiceSupabase } from '@/lib/supabase';
import { getUserStanceHistory } from '@/lib/stances/service';
import type { StanceHistoryItem } from '@/lib/stances/types';
import {
  computeUserMajorityAlignment,
  countUniqueEngagedIssues,
  pickPollIssuesForUserStances,
  type EngagedStance,
  type UserProfileImpact,
} from '@/lib/profile/user-impact-model';

export type { UserProfileImpact } from '@/lib/profile/user-impact-model';

function toEngagedStances(history: StanceHistoryItem[]): EngagedStance[] {
  return history
    .filter(
      (row): row is StanceHistoryItem & { stance: EngagedStance['stance'] } =>
        row.stance === 'enig' || row.stance === 'uenig',
    )
    .map((row) => ({
      issueId: row.stortinget_issue_id,
      stance: row.stance,
    }));
}

async function loadPollRowsForIssues(issueIds: string[]) {
  if (issueIds.length === 0) {
    return [];
  }
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('polls')
    .select('stortinget_issue_id, title')
    .in('stortinget_issue_id', issueIds)
    .eq('track', 'stortinget')
    .in('status', ['open', 'closed'])
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data
    .map((row) => ({
      issueId: String(row.stortinget_issue_id ?? '').trim(),
      title: typeof row.title === 'string' ? row.title : '',
    }))
    .filter((row) => row.issueId.length > 0);
}

export async function loadUserProfileImpact(userId: string): Promise<UserProfileImpact> {
  const service = getServiceSupabase();
  const history = await getUserStanceHistory(service, userId);
  const engagedStances = toEngagedStances(history);
  const issueIds = [...new Set(engagedStances.map((row) => row.issueId))];

  const [totalsByIssue, pollRows] = await Promise.all([
    issueIds.length > 0 ? getParticipationTotalsBatch(issueIds) : Promise.resolve({}),
    loadPollRowsForIssues(issueIds),
  ]);

  const majorityAlignment = computeUserMajorityAlignment(engagedStances, totalsByIssue);
  const titlesByIssue = new Map<string, string>();
  for (const row of history) {
    const title = row.title?.trim();
    if (title && !titlesByIssue.has(row.stortinget_issue_id)) {
      titlesByIssue.set(row.stortinget_issue_id, title);
    }
  }
  const pollRowsWithTitles = pollRows.map((row) => ({
    issueId: row.issueId,
    title: row.title.trim() || titlesByIssue.get(row.issueId) || '',
  }));
  const pollIssues = pickPollIssuesForUserStances(engagedStances, pollRowsWithTitles);

  return {
    opinionatedIssueCount: countUniqueEngagedIssues(engagedStances),
    majorityAlignment,
    pollIssues,
  };
}