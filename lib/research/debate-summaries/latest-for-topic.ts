import { getServiceSupabase } from '@/lib/supabase';
import { parseDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';
import type { ParsedDebatePackageMetrics } from '@/lib/research/debate-summaries/standpoint-metrics';

export type LatestDebateSummaryForTopic = {
  packageId: string;
  periodStart: string;
  periodEnd: string;
  metrics: ParsedDebatePackageMetrics;
  engasjement: number | null;
};

export async function loadLatestDebateSummaryForTopic(
  researchTopicId: string,
): Promise<LatestDebateSummaryForTopic | null> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('debate_summary_packages')
    .select('id, period_start, period_end, standpoints, analyzed_comment_count, engasjement')
    .eq('research_topic_id', researchTopicId)
    .order('period_end', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  const engasjementRaw = data.engasjement;
  const engasjement =
    typeof engasjementRaw === 'number' && Number.isFinite(engasjementRaw) && engasjementRaw >= 0
      ? Math.floor(engasjementRaw)
      : null;

  return {
    packageId: String(data.id),
    periodStart: String(data.period_start),
    periodEnd: String(data.period_end),
    metrics: parseDebatePackageMetrics({
      standpoints: data.standpoints,
      analyzedCommentCount: data.analyzed_comment_count,
    }),
    engasjement,
  };
}