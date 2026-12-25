import 'server-only';

import { generateWithAnswerLlm, isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import {
  fetchRybbitMetric,
  fetchRybbitTopPages,
  readRybbitAdminClientConfigFromEnv,
  RYBBIT_SEARCH_METRIC_PARAMETERS,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';
import { loadInsightCoverageSnapshot } from '@/lib/admin/editorial-insight/load-coverage-snapshot';
import {
  buildDeterministicRationale,
  computeDeterministicInterestScore,
  sortBlogDraftsByInterest,
  type InterestScoreDeterministicFactors,
  type InterestScoreSharedContext,
} from '@/lib/admin/editorial-insight/interest-score-deterministic';
import { loadAnonymizedReaderSignals } from '@/lib/admin/editorial-insight/load-reader-signals';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

export type BlogDraftInterestScore = {
  interestScore: number;
  rationale: string;
  aiUsed: boolean;
  factors: InterestScoreDeterministicFactors;
};

export type { InterestScoreDeterministicFactors, InterestScoreSharedContext };
export { computeDeterministicInterestScore, sortBlogDraftsByInterest };

const AI_TIMEOUT_MS = 9_000;

export async function loadInterestScoreSharedContext(): Promise<InterestScoreSharedContext> {
  const readerSignals = await loadAnonymizedReaderSignals();
  const coverage = await loadInsightCoverageSnapshot();
  const recentBlogTitleTokens = new Set<string>();

  const searchHits: Array<{ keyword: string; hits: number }> = [];
  const rybbit = readRybbitAdminClientConfigFromEnv();
  let rybbitGrowthPct: number | null = null;
  let topPaths: Array<{ path: string; views: number }> = [];

  if (rybbit) {
    const [pages7, pages30, ...metricAttempts] = await Promise.all([
      fetchRybbitTopPages(rybbit, 7),
      fetchRybbitTopPages(rybbit, 30),
      ...RYBBIT_SEARCH_METRIC_PARAMETERS.map((parameter) =>
        fetchRybbitMetric(rybbit, 30, parameter),
      ),
    ]);
    topPaths = (pages30 ?? []).map((row) => ({ path: row.path, views: row.pageviews }));

    const sum = (rows: Array<{ pageviews: number }> | null) =>
      (rows ?? []).reduce((acc, row) => acc + row.pageviews, 0);
    const v7 = sum(pages7);
    const v30 = sum(pages30);
    if (v7 > 0 && v30 > v7) {
      const weeklyAvgFrom30 = v30 / (30 / 7);
      if (weeklyAvgFrom30 > 0) {
        rybbitGrowthPct = ((v7 - weeklyAvgFrom30) / weeklyAvgFrom30) * 100;
      }
    } else if (v7 > 0) {
      rybbitGrowthPct = 12;
    }

    for (const metric of metricAttempts) {
      if (!metric?.length) continue;
      for (const row of metric) {
        if (typeof row.value !== 'string' || row.pageviews <= 0) continue;
        searchHits.push({ keyword: row.value.trim().toLocaleLowerCase('nb-NO'), hits: row.pageviews });
      }
    }
  }

  for (const slug of coverage.blogSlugs) {
    for (const token of slug.replace(/-/g, ' ').toLocaleLowerCase('nb-NO').split(/\s+/)) {
      if (token.length > 2) recentBlogTitleTokens.add(token);
    }
  }

  for (const signal of readerSignals) {
    if (signal.source === 'sok') {
      const keyword = signal.label.trim().toLocaleLowerCase('nb-NO');
      if (keyword) searchHits.push({ keyword, hits: signal.hits });
    }
  }

  let innspillCount = readerSignals.filter((s) => s.source === 'innspill').length;
  if (innspillCount === 0) {
    innspillCount = readerSignals.length;
  }

  return {
    rybbitGrowthPct,
    topPaths,
    searchHits,
    readerSignals,
    recentBlogTitleTokens,
    pollIssueIds: coverage.pollIssueIds,
    engagement: { innspillCount, pollCount: coverage.pollIssueIds.size },
  };
}

export async function scoreBlogDraftInterest(
  draft: BlogDraftReviewItem,
  context: InterestScoreSharedContext,
): Promise<BlogDraftInterestScore> {
  const deterministic = computeDeterministicInterestScore(draft, context);

  if (!isAnswerLlmConfigured()) {
    return {
      interestScore: deterministic.score,
      rationale: buildDeterministicRationale(deterministic.factors, deterministic.matchPaths),
      aiUsed: false,
      factors: deterministic.factors,
    };
  }

  const prompt = `Du er redaksjonsassistent for Folkets Meninger (norsk bokmål).
Gi KUN JSON på formen {"interestScore":0-100,"rationale":"..."}.
Begrunnelsen skal være én kort setning på norsk bokmål og kun referere til tallene under — ikke finn på data.

Bloggutkast:
- Tittel: ${draft.title}
- Ingress: ${draft.excerpt.slice(0, 200)}

Deterministiske signaler:
- Rybbit vekst (7d vs 30d): ${deterministic.factors.rybbitGrowthPct ?? 'ukjent'} %
- Nettstedsengasjement (matchede sider): ${deterministic.factors.siteEngagementScore}/100
- Leserspørsmål/forskning: ${deterministic.factors.readerResearchScore}/100
- Aktualitet (utkast): ${deterministic.factors.recencyScore}/100
- Dekningsjustering: ${deterministic.factors.coverageAdjustment}
- Baseline-score: ${deterministic.score}/100
- Relaterte stier: ${deterministic.matchPaths.join(', ') || 'ingen'}`;

  try {
    const raw = await generateWithAnswerLlm(prompt, { timeoutMs: AI_TIMEOUT_MS });
    const parsed = JSON.parse(raw) as { interestScore?: number; rationale?: string };
    const aiScore =
      typeof parsed.interestScore === 'number' && Number.isFinite(parsed.interestScore)
        ? Math.max(0, Math.min(100, Math.round(parsed.interestScore)))
        : deterministic.score;
    const rationale =
      typeof parsed.rationale === 'string' && parsed.rationale.trim()
        ? parsed.rationale.trim()
        : buildDeterministicRationale(deterministic.factors, deterministic.matchPaths);
    return {
      interestScore: aiScore,
      rationale,
      aiUsed: true,
      factors: deterministic.factors,
    };
  } catch {
    return {
      interestScore: deterministic.score,
      rationale: buildDeterministicRationale(deterministic.factors, deterministic.matchPaths),
      aiUsed: false,
      factors: deterministic.factors,
    };
  }
}

export async function enrichBlogDraftsWithInterestScores(
  drafts: BlogDraftReviewItem[],
  options: { skipAi?: boolean } = {},
): Promise<Array<BlogDraftReviewItem & { interestScore: number; interestRationale: string }>> {
  const context = await loadInterestScoreSharedContext();
  const enriched: Array<BlogDraftReviewItem & { interestScore: number; interestRationale: string }> =
    [];

  for (const draft of drafts) {
    if (options.skipAi) {
      const deterministic = computeDeterministicInterestScore(draft, context);
      enriched.push({
        ...draft,
        interestScore: deterministic.score,
        interestRationale: buildDeterministicRationale(deterministic.factors, deterministic.matchPaths),
      });
      continue;
    }
    const scored = await scoreBlogDraftInterest(draft, context);
    enriched.push({
      ...draft,
      interestScore: scored.interestScore,
      interestRationale: scored.rationale,
    });
  }

  return enriched;
}