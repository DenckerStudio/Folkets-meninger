import {
  aggregateResearchTopicSeriousnessScore,
  researchSeriousnessFromSignalFields,
} from '@/lib/research/seriousness-score';
import type { TopicExternalSignalRow } from '@/lib/polls/threshold/external-signals/types';
import type { PollThresholdTopicSignals } from '@/lib/polls/threshold/types';
import type { PollThresholdConfig } from '@/lib/polls/threshold/config';

export type RedditSignalRow = {
  id: string;
  score: number;
  num_comments: number;
  ai_relevance: number | null;
  contention: number | string | null;
  last_seen_at: string;
};

export type ActionSourceRow = {
  id: string;
  url_canonical: string;
  fetched_at: string;
  published_at: string | null;
  signal_only: boolean;
};

export type UserOpinionRow = {
  id: string;
  created_at: string;
};

function parseContention(raw: number | string | null): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (raw == null) return 0;
  const n = Number.parseFloat(String(raw));
  return Number.isFinite(n) ? n : 0;
}

function inWindow(iso: string, startMs: number, endMs: number): boolean {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && t >= startMs && t <= endMs;
}

function activityUnits(score: number, comments: number): number {
  return Math.max(0, score) + Math.max(0, comments);
}

export function buildDistinctSourceKeys(input: {
  redditInWindow: RedditSignalRow[];
  actionInWindow: ActionSourceRow[];
  externalInWindow: TopicExternalSignalRow[];
  opinionsInWindow: UserOpinionRow[];
  userWeight: number;
  redditWeight: number;
  actionWeight: number;
  externalWeight: number;
}): string[] {
  const keys = new Set<string>();
  for (const op of input.opinionsInWindow) {
    for (let i = 0; i < input.userWeight; i += 1) {
      keys.add(`user:opinion:${op.id}`);
    }
  }
  for (const row of input.redditInWindow) {
    for (let i = 0; i < input.redditWeight; i += 1) {
      keys.add(`reddit:thread:${row.id}`);
    }
  }
  for (const src of input.actionInWindow) {
    if (src.signal_only) continue;
    for (let i = 0; i < input.actionWeight; i += 1) {
      keys.add(`action:source:${src.url_canonical || src.id}`);
    }
  }
  for (const ext of input.externalInWindow) {
    for (let i = 0; i < input.externalWeight; i += 1) {
      keys.add(`external:${ext.kind}:${ext.external_id}`);
    }
  }
  return [...keys];
}

export function averageRelevanceFromSignals(rows: RedditSignalRow[]): number | null {
  const values = rows
    .map((r) => (r.ai_relevance != null ? Number(r.ai_relevance) : null))
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function computeGrowthActivities(
  redditRows: RedditSignalRow[],
  actionRows: ActionSourceRow[],
  nowMs: number,
  config: Pick<PollThresholdConfig, 'growthRecentDays' | 'growthBaselinePeriodCount'>,
): { recent: number; baseline: number | null } {
  const recentStart = nowMs - config.growthRecentDays * 86_400_000;
  const recentEnd = nowMs;

  let recent = 0;
  for (const row of redditRows) {
    if (inWindow(row.last_seen_at, recentStart, recentEnd)) {
      recent += activityUnits(row.score, row.num_comments);
    }
  }
  recent += actionRows.filter((s) => inWindow(s.fetched_at, recentStart, recentEnd)).length;

  const baselines: number[] = [];
  for (let i = 1; i <= config.growthBaselinePeriodCount; i += 1) {
    const periodEnd = recentStart - (i - 1) * config.growthRecentDays * 86_400_000;
    const periodStart = periodEnd - config.growthRecentDays * 86_400_000;
    let periodActivity = 0;
    for (const row of redditRows) {
      if (inWindow(row.last_seen_at, periodStart, periodEnd)) {
        periodActivity += activityUnits(row.score, row.num_comments);
      }
    }
    periodActivity += actionRows.filter((s) =>
      inWindow(s.fetched_at, periodStart, periodEnd),
    ).length;
    baselines.push(periodActivity);
  }

  const nonzero = baselines.filter((b) => b > 0);
  const baseline =
    baselines.length > 0
      ? baselines.reduce((a, b) => a + b, 0) / baselines.length
      : null;

  if (baseline === 0 && nonzero.length === 0) {
    return { recent, baseline: null };
  }
  return { recent, baseline };
}

export function assembleTopicSignals(input: {
  redditRows: RedditSignalRow[];
  actionRows: ActionSourceRow[];
  externalRows: TopicExternalSignalRow[];
  opinionsInWindow: UserOpinionRow[];
  hasBlockingPoll: boolean;
  recentlyClosedPoll: boolean;
  stortingetIssueInTreatment: boolean;
  openHearingOnIssue: boolean;
  nowMs: number;
  config: PollThresholdConfig;
  breadthWindowDays: number;
}): PollThresholdTopicSignals {
  const breadthStart = input.nowMs - input.breadthWindowDays * 86_400_000;
  const redditInWindow = input.redditRows.filter((r) =>
    inWindow(r.last_seen_at, breadthStart, input.nowMs),
  );
  const actionInWindow = input.actionRows.filter((s) =>
    inWindow(s.fetched_at, breadthStart, input.nowMs),
  );
  const externalInWindow = input.externalRows.filter((row) =>
    inWindow(row.published_at, breadthStart, input.nowMs),
  );

  const seriousnessScores = input.redditRows.map((row) =>
    researchSeriousnessFromSignalFields(
      row.score,
      parseContention(row.contention),
      row.ai_relevance,
    ),
  );

  const growth = computeGrowthActivities(
    input.redditRows,
    input.actionRows,
    input.nowMs,
    input.config,
  );

  return {
    distinctSourceKeys: buildDistinctSourceKeys({
      redditInWindow,
      actionInWindow,
      externalInWindow,
      opinionsInWindow: input.opinionsInWindow,
      userWeight: input.config.userSignalWeight,
      redditWeight: input.config.redditSignalWeight,
      actionWeight: input.config.actionSourceWeight,
      externalWeight: input.config.externalSignalWeight,
    }),
    averageRelevance: averageRelevanceFromSignals(redditInWindow),
    signalCount: input.redditRows.length,
    seriousnessScore: aggregateResearchTopicSeriousnessScore(seriousnessScores),
    recentActivity: growth.recent,
    baselineActivity: growth.baseline,
    hasBlockingPoll: input.hasBlockingPoll,
    recentlyClosedPoll: input.recentlyClosedPoll,
    stortingetIssueInTreatment: input.stortingetIssueInTreatment,
    openHearingOnIssue: input.openHearingOnIssue,
  };
}

export function isoWeekStartUtc(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  if (day !== 1) d.setUTCDate(d.getUTCDate() - (day - 1));
  return d.toISOString().slice(0, 10);
}