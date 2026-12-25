import type { EditorialInsightReaderSignal } from '@/lib/admin/editorial-insight/types';
import type { BlogDraftReviewItem } from '@/lib/admin/blog-review';

export type InterestScoreDeterministicFactors = {
  rybbitGrowthPct: number | null;
  siteEngagementScore: number;
  recencyScore: number;
  coverageAdjustment: number;
  readerResearchScore: number;
};

export type InterestScoreSharedContext = {
  rybbitGrowthPct: number | null;
  topPaths: Array<{ path: string; views: number }>;
  searchHits: Array<{ keyword: string; hits: number }>;
  readerSignals: EditorialInsightReaderSignal[];
  recentBlogTitleTokens: Set<string>;
  pollIssueIds: Set<string>;
  engagement: { innspillCount: number; pollCount: number };
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function tokenize(text: string): string[] {
  return text
    .toLocaleLowerCase('nb-NO')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((part) => part.length > 2);
}

function overlapScore(haystack: string, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const lower = haystack.toLocaleLowerCase('nb-NO');
  let hits = 0;
  for (const token of tokens) {
    if (lower.includes(token)) hits += 1;
  }
  return hits / tokens.length;
}

export function computeDeterministicInterestScore(
  draft: BlogDraftReviewItem,
  context: InterestScoreSharedContext,
): { score: number; factors: InterestScoreDeterministicFactors; matchPaths: string[] } {
  const tokens = [...new Set([...tokenize(draft.title), ...tokenize(draft.excerpt)])];
  const matchPaths = context.topPaths
    .filter((row) => overlapScore(`${row.path}`, tokens) > 0.2)
    .slice(0, 6)
    .map((row) => row.path);

  const matchedViews = context.topPaths
    .filter((row) => matchPaths.includes(row.path))
    .reduce((sum, row) => sum + row.views, 0);

  const engagementBoost = Math.min(
    30,
    context.engagement.innspillCount * 2 + context.engagement.pollCount * 0.05,
  );
  const siteEngagementScore = clampScore(Math.log10(matchedViews + 1) * 22 + engagementBoost);

  let rybbitPart = 35;
  if (context.rybbitGrowthPct !== null) {
    rybbitPart = clampScore(50 + context.rybbitGrowthPct * 0.8);
  }

  let readerResearchScore = 0;
  for (const signal of context.readerSignals) {
    const hit = overlapScore(signal.label, tokens);
    if (hit > 0) readerResearchScore += signal.hits * 8 * hit;
  }
  for (const row of context.searchHits) {
    const hit = overlapScore(row.keyword, tokens);
    if (hit > 0) readerResearchScore += row.hits * hit * 2;
  }
  readerResearchScore = clampScore(readerResearchScore);

  let coverageAdjustment = 0;
  let overlapRecent = 0;
  for (const token of tokens) {
    if (context.recentBlogTitleTokens.has(token)) overlapRecent += 1;
  }
  if (overlapRecent >= 2) {
    coverageAdjustment = -18;
  } else if (overlapRecent === 0 && readerResearchScore > 20) {
    coverageAdjustment = 12;
  }

  let recencyScore = clampScore(
    draft.updatedAt ? Math.max(10, 40 - (Date.now() - Date.parse(draft.updatedAt)) / 86_400_000) : 25,
  );
  if (draft.argumentMap?.theme) {
    const themeHit = overlapScore(draft.argumentMap.theme, tokens);
    if (themeHit > 0.3) {
      recencyScore = clampScore(recencyScore + 10);
    }
  }

  const raw =
    rybbitPart * 0.28 +
    siteEngagementScore * 0.22 +
    recencyScore * 0.15 +
    readerResearchScore * 0.25 +
    coverageAdjustment +
    10;

  return {
    score: clampScore(raw),
    factors: {
      rybbitGrowthPct: context.rybbitGrowthPct,
      siteEngagementScore,
      recencyScore,
      coverageAdjustment,
      readerResearchScore,
    },
    matchPaths,
  };
}

export function buildDeterministicRationale(
  factors: InterestScoreDeterministicFactors,
  matchPaths: string[],
): string {
  const growth =
    factors.rybbitGrowthPct === null
      ? 'Trafikkvekst ukjent'
      : `${Math.round(factors.rybbitGrowthPct)} % vekst i trafikk`;
  const paths = matchPaths.length > 0 ? `, med trafikk på ${matchPaths.length} relaterte sider` : '';
  return `${growth}, lesersignaler ${factors.readerResearchScore}/100 og engasjement ${factors.siteEngagementScore}/100${paths}.`;
}

export function sortBlogDraftsByInterest<
  T extends { interestScore?: number; updatedAt: string | null },
>(drafts: T[], sort: 'interest' | '-updatedAt'): T[] {
  const copy = [...drafts];
  if (sort === '-updatedAt') {
    copy.sort((a, b) => Date.parse(b.updatedAt ?? '') - Date.parse(a.updatedAt ?? ''));
    return copy;
  }
  copy.sort(
    (a, b) =>
      (b.interestScore ?? 0) - (a.interestScore ?? 0) ||
      Date.parse(b.updatedAt ?? '') - Date.parse(a.updatedAt ?? ''),
  );
  return copy;
}