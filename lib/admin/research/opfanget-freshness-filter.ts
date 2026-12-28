import 'server-only';

import { isOppfangetRedditRow, type OppfangetRow } from '@/lib/admin/oppfanget/types';
import { loadResearchTopicSeriousnessSummary } from '@/lib/admin/research/topic-service';
import { resolveFreshnessConfig } from '@/lib/freshness/config';
import { evaluateFreshness, mapExceptionToReason } from '@/lib/freshness/evaluate';
import {
  loadFreshnessFactsForResearchTopic,
  loadFreshnessFactsForStortingetIssue,
} from '@/lib/freshness/load-facts';
import type { ResearchTopicRow } from '@/lib/admin/research/topic-types';
import type { FreshnessDecisionFacts } from '@/lib/freshness/types';
import { getServiceSupabase } from '@/lib/supabase';

export type OppfangetFreshnessFilterConfig = {
  staleDays?: number;
  recentDays?: number;
  researchSeriousnessMin?: number;
  nowMs?: number;
};

function readDays(envKey: string, fallback: number): number {
  const raw = process.env[envKey];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function readResearchMin(): number {
  const raw = process.env.ADMIN_RESEARCH_FRESHNESS_SERIOUSNESS_MIN;
  if (raw === undefined || raw.trim() === '') return 60;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 60;
}

function resolveConfig(config: OppfangetFreshnessFilterConfig = {}) {
  return resolveFreshnessConfig({
    staleDays: config.staleDays ?? readDays('ADMIN_RESEARCH_STALE_DAYS', 90),
    recentDays: config.recentDays ?? readDays('ADMIN_RESEARCH_RECENT_DAYS', 30),
  });
}

async function passesResearchForIssue(issueId: string, minSeriousness: number): Promise<boolean> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return false;
  const service = getServiceSupabase();
  const { data } = await service
    .from('research_topics')
    .select('id, source_kind, cluster_id, reddit_signal_id, stortinget_issue_id, updated_at')
    .eq('stortinget_issue_id', issueId)
    .order('updated_at', { ascending: false })
    .limit(8);

  const topics = data ?? [];
  if (!topics.length) return false;

  let best = 0;
  for (const topic of topics) {
    const summary = await loadResearchTopicSeriousnessSummary(topic);
    if (summary.seriousnessScore > best) best = summary.seriousnessScore;
  }
  return best >= minSeriousness;
}

async function factsForClusterRow(
  row: OppfangetRow,
  config: ReturnType<typeof resolveConfig>,
  now: Date,
  researchMin: number,
): Promise<FreshnessDecisionFacts> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return {
      last_activity_at: row.lastSeenAt,
      related_new_item_at: null,
      latest_opinion_at: null,
    };
  }

  const service = getServiceSupabase();
  const { data: topics } = await service
    .from('research_topics')
    .select('id, source_kind, cluster_id, reddit_signal_id, stortinget_issue_id, updated_at')
    .eq('cluster_id', row.id)
    .order('updated_at', { ascending: false })
    .limit(3);

  const topic = topics?.[0];
  const issueId = topic?.stortinget_issue_id?.trim() ?? '';
  const passesResearch = issueId
    ? await passesResearchForIssue(issueId, researchMin)
    : false;

  if (topic && issueId) {
    return loadFreshnessFactsForResearchTopic(topic as ResearchTopicRow, issueId, {
      passes_research_threshold: passesResearch,
      config,
      now,
    });
  }

  return {
    last_activity_at: row.lastSeenAt,
    related_new_item_at: null,
    latest_opinion_at: null,
    passes_research_threshold: passesResearch,
  };
}

async function factsForRow(
  row: OppfangetRow,
  config: ReturnType<typeof resolveConfig>,
  now: Date,
  researchMin: number,
): Promise<FreshnessDecisionFacts> {
  if (isOppfangetRedditRow(row)) {
    const issueId = row.relatedIssueId?.trim();
    if (issueId) {
      const passesResearch = await passesResearchForIssue(issueId, researchMin);
      return loadFreshnessFactsForStortingetIssue(issueId, {
        passes_research_threshold: passesResearch,
        config,
        now,
      });
    }
    return {
      last_activity_at: row.lastSeenAt,
      related_new_item_at: null,
      latest_opinion_at: null,
    };
  }

  return factsForClusterRow(row, config, now, researchMin);
}

function skipLog(row: OppfangetRow, reason: string, detail: Record<string, unknown>): void {
  console.info(
    '[research] hopper over stale rad',
    JSON.stringify({
      id: row.id,
      kind: isOppfangetRedditRow(row) ? 'reddit' : 'cluster',
      reason,
      ...detail,
    }),
  );
}

/** Ferskhetsfilter med full freshness-matrise (konfigurerbart via env). */
export async function filterOppfangetRowsByFreshnessAsync(
  rows: OppfangetRow[],
  config: OppfangetFreshnessFilterConfig = {},
): Promise<OppfangetRow[]> {
  const fullConfig = resolveConfig(config);
  const now = new Date(config.nowMs ?? Date.now());
  const researchMin = config.researchSeriousnessMin ?? readResearchMin();
  const kept: OppfangetRow[] = [];

  for (const row of rows) {
    const facts = await factsForRow(row, fullConfig, now, researchMin);
    const decision = evaluateFreshness(facts, now, fullConfig);
    if (decision.allowed) {
      kept.push(row);
      continue;
    }
    let logReason: string = decision.reason;
    if (decision.reason === 'stale_no_exception') {
      logReason = 'ingen_aktivitet_90d_uten_unntak';
    } else if (decision.exception) {
      logReason = mapExceptionToReason(decision.exception);
    }
    skipLog(row, logReason, {
      freshness_reason: decision.reason,
      exception: decision.exception ?? null,
      last_activity_at: facts.last_activity_at,
    });
  }

  return kept;
}