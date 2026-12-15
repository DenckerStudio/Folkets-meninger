import { getServiceSupabase } from '@/lib/supabase';
import type { PollThresholdCriterionResult } from '@/lib/polls/threshold/types';
import { routes } from '@/lib/routes';

export type AdminPollThresholdCandidateRow = {
  id: string;
  researchTopicId: string;
  title: string | null;
  issueId: string | null;
  criteria: PollThresholdCriterionResult[];
  weightedScore: number;
  eligible: boolean;
  visible: boolean;
  pollDraftId: string | null;
  alertedAt: string | null;
  updatedAt: string;
  pollEditHref: string | null;
  topicHref: string;
};

export async function listAdminPollThresholdCandidates(): Promise<AdminPollThresholdCandidateRow[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('poll_threshold_candidates')
    .select(
      'id, research_topic_id, title_snapshot, stortinget_issue_id, criteria, weighted_score, eligible, visible, poll_draft_id, alerted_at, updated_at',
    )
    .eq('visible', true)
    .order('weighted_score', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error || !data) return [];

  return data.map((row) => {
    const pollDraftId =
      row.poll_draft_id != null ? String(row.poll_draft_id) : null;
    return {
      id: String(row.id),
      researchTopicId: String(row.research_topic_id),
      title: typeof row.title_snapshot === 'string' ? row.title_snapshot : null,
      issueId:
        typeof row.stortinget_issue_id === 'string' ? row.stortinget_issue_id : null,
      criteria: Array.isArray(row.criteria)
        ? (row.criteria as PollThresholdCriterionResult[])
        : [],
      weightedScore: Number(row.weighted_score ?? 0),
      eligible: Boolean(row.eligible),
      visible: Boolean(row.visible),
      pollDraftId,
      alertedAt: typeof row.alerted_at === 'string' ? row.alerted_at : null,
      updatedAt: String(row.updated_at),
      pollEditHref:
        pollDraftId && typeof row.stortinget_issue_id === 'string'
          ? routes.adminSakPoll(row.stortinget_issue_id)
          : pollDraftId
            ? `${routes.adminGodkjenning}?type=sak-utkast&pollId=${encodeURIComponent(pollDraftId)}`
            : null,
      topicHref: routes.adminResearchTopic(String(row.research_topic_id)),
    };
  });
}