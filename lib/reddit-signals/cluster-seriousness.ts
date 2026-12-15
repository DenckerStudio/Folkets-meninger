import {
  aggregateResearchTopicSeriousnessScore,
  researchSeriousnessFromSignalFields,
} from '@/lib/research/seriousness-score';
import type { RedditClusterSummary } from '@/lib/reddit-signals/cluster-types';
import type { RedditSignalAdminRow } from '@/lib/reddit-signals/types';

export type RedditClusterSeriousnessDbRow = {
  cluster_id: string;
  score: number;
  contention: number | string;
  ai_relevance: number | null;
};

function parseContention(raw: number | string): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const parsed = Number.parseFloat(String(raw));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function aggregateSeriousnessByClusterId(
  rows: RedditClusterSeriousnessDbRow[],
): Record<string, number> {
  const scoresByCluster = new Map<string, number[]>();
  for (const row of rows) {
    const clusterId = row.cluster_id?.trim();
    if (!clusterId) continue;
    const signalScore = researchSeriousnessFromSignalFields(
      row.score,
      parseContention(row.contention),
      row.ai_relevance,
    );
    const bucket = scoresByCluster.get(clusterId) ?? [];
    bucket.push(signalScore);
    scoresByCluster.set(clusterId, bucket);
  }
  const out: Record<string, number> = {};
  for (const [clusterId, scores] of scoresByCluster) {
    out[clusterId] = aggregateResearchTopicSeriousnessScore(scores);
  }
  return out;
}

export function applySeriousnessToClusterSummaries(
  clusters: RedditClusterSummary[],
  seriousnessByClusterId: Record<string, number>,
): RedditClusterSummary[] {
  return clusters.map((cluster) => ({
    ...cluster,
    seriousnessScore: seriousnessByClusterId[cluster.clusterId] ?? cluster.seriousnessScore ?? 0,
  }));
}

export function seriousnessByClusterFromSignalRows(
  rows: RedditSignalAdminRow[],
): Record<string, number> {
  return aggregateSeriousnessByClusterId(
    rows
      .filter((row) => row.clusterId?.trim())
      .map((row) => ({
        cluster_id: row.clusterId!,
        score: row.score,
        contention: row.contention,
        ai_relevance: row.aiRelevance,
      })),
  );
}