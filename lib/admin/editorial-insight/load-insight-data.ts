import 'server-only';

import { loadAdminAnalyticsOverview } from '@/lib/admin/analytics/overview';
import {
  fetchRybbitMetric,
  fetchRybbitTopPages,
  readRybbitAdminClientConfigFromEnv,
  RYBBIT_SEARCH_METRIC_PARAMETERS,
} from '@/lib/admin/analytics/rybbit-admin-client.shared';
import { loadUmamiAdminStatsDirect } from '@/lib/admin/analytics/umami-admin-stats';
import { loadFormbricksAdminSurveys } from '@/lib/admin/formbricks/formbricks-admin-client';
import { loadFormbricksInsightFeedback } from '@/lib/admin/formbricks/formbricks-insight-responses';
import { analyzeContentGap } from '@/lib/admin/editorial-insight/gap-analysis';
import { loadInsightCoverageSnapshot } from '@/lib/admin/editorial-insight/load-coverage-snapshot';
import { loadAnonymizedReaderSignals } from '@/lib/admin/editorial-insight/load-reader-signals';
import { mergeEditorialInsightTopPages } from '@/lib/admin/editorial-insight/merge-top-pages';
import {
  classifyInsightContentPath,
} from '@/lib/admin/editorial-insight/path-filter';
import {
  fallbackInsightLabel,
  resolveInsightPageTitles,
} from '@/lib/admin/editorial-insight/resolve-page-titles';
import { loadEditorialInsightFormbricksThemes } from '@/lib/admin/editorial-insight/formbricks-theme-summaries';
import { enrichInsightThemesWithNewsValue } from '@/lib/admin/editorial-insight/news-value-score';
import { groupInsightThemesHybrid } from '@/lib/admin/editorial-insight/theme-grouping';
import type { EditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';
import {
  extractSearchKeywordsFromPathMetrics,
  mergeEditorialInsightSearchKeywords,
  type RawSearchContribution,
} from '@/lib/admin/editorial-insight/search-keywords';
import type {
  EditorialInsightPayload,
  EditorialInsightSourceState,
} from '@/lib/admin/editorial-insight/types';

function sourceReady(): EditorialInsightSourceState {
  return { status: 'ready' };
}

function sourceNotConfigured(message = 'Ikke konfigurert'): EditorialInsightSourceState {
  return { status: 'not_configured', message };
}

function sourceUnavailable(message = 'Utilgjengelig'): EditorialInsightSourceState {
  return { status: 'unavailable', message };
}

async function loadSupabaseTopPaths(
  adminUserId: string,
  periodDays: EditorialInsightPeriodDays,
): Promise<
  | { state: EditorialInsightSourceState; paths: Array<{ path: string; views: number }> }
> {
  if (periodDays !== 30) {
    return {
      state: sourceNotConfigured('Førsteparts statistikk vises bare for 30 dager'),
      paths: [],
    };
  }
  try {
    const overview = await loadAdminAnalyticsOverview(adminUserId);
    if (!overview.ready || !overview.traffic?.topPaths?.length) {
      return { state: sourceNotConfigured('Ingen førsteparts data ennå'), paths: [] };
    }
    return {
      state: sourceReady(),
      paths: overview.traffic.topPaths.map((row) => ({
        path: row.path,
        views: row.views,
      })),
    };
  } catch {
    return { state: sourceUnavailable(), paths: [] };
  }
}

export async function loadEditorialInsightPayload(args: {
  adminUserId: string;
  periodDays: EditorialInsightPeriodDays;
}): Promise<EditorialInsightPayload> {
  const { adminUserId, periodDays } = args;
  const pageContributions: Parameters<typeof mergeEditorialInsightTopPages>[0] = [];
  const searchContributions: RawSearchContribution[] = [];

  let topPagesSource: EditorialInsightSourceState = sourceNotConfigured();
  let searchSource: EditorialInsightSourceState = sourceNotConfigured();
  let formbricksSource: EditorialInsightSourceState = sourceNotConfigured();

  const rybbitConfig = readRybbitAdminClientConfigFromEnv();
  if (rybbitConfig) {
    const [rybbitPages, ...metricAttempts] = await Promise.all([
      fetchRybbitTopPages(rybbitConfig, periodDays),
      ...RYBBIT_SEARCH_METRIC_PARAMETERS.map((parameter) =>
        fetchRybbitMetric(rybbitConfig, periodDays, parameter),
      ),
    ]);

    if (rybbitPages && rybbitPages.length > 0) {
      topPagesSource = sourceReady();
      for (const row of rybbitPages) {
        pageContributions.push({
          path: row.path,
          views: row.pageviews,
          source: 'rybbit',
        });
      }
      searchContributions.push(
        ...extractSearchKeywordsFromPathMetrics(
          rybbitPages.map((row) => ({ path: row.path, views: row.pageviews })),
          'rybbit',
        ),
      );
    }

    for (const metricRows of metricAttempts) {
      if (!metricRows?.length) continue;
      searchSource = sourceReady();
      for (const row of metricRows) {
        searchContributions.push({
          keyword: row.value,
          hits: row.count || row.pageviews,
          source: 'rybbit',
        });
      }
      break;
    }

    if (rybbitPages === null) {
      topPagesSource = sourceUnavailable();
    }
  }

  if (topPagesSource.status !== 'ready' || searchSource.status !== 'ready') {
    const umami = await loadUmamiAdminStatsDirect(periodDays, fetch);
    if (umami.status === 'ready') {
      if (topPagesSource.status !== 'ready' && umami.data.topPages.length > 0) {
        topPagesSource = sourceReady();
        for (const row of umami.data.topPages) {
          pageContributions.push({
            path: row.path,
            views: row.views,
            source: 'umami',
          });
        }
      }
      if (searchSource.status !== 'ready') {
        const fromUmami = extractSearchKeywordsFromPathMetrics(umami.data.topPages, 'umami');
        if (fromUmami.length > 0) {
          searchSource = sourceReady();
          searchContributions.push(...fromUmami);
        }
      }
    } else if (umami.status === 'not_configured' && topPagesSource.status === 'not_configured') {
      topPagesSource = sourceNotConfigured();
    } else if (umami.status === 'error' && topPagesSource.status === 'not_configured') {
      topPagesSource = sourceUnavailable();
    }
  }

  const supabase = await loadSupabaseTopPaths(adminUserId, periodDays);
  if (supabase.paths.length > 0) {
    topPagesSource = sourceReady();
    for (const row of supabase.paths) {
      pageContributions.push({
        path: row.path,
        views: row.views,
        source: 'supabase',
      });
    }
    if (searchSource.status !== 'ready' && periodDays === 30) {
      searchContributions.push(
        ...extractSearchKeywordsFromPathMetrics(supabase.paths, 'supabase'),
      );
    }
  } else if (topPagesSource.status === 'not_configured' && supabase.state.status === 'ready') {
    topPagesSource = supabase.state;
  }

  const mergedPages = mergeEditorialInsightTopPages(pageContributions);
  const titleMap = await resolveInsightPageTitles(mergedPages.map((row) => row.path));
  const coverage = await loadInsightCoverageSnapshot();

  const topPages = mergedPages.map((row) => {
    const resolvedTitle = titleMap.get(row.path) ?? fallbackInsightLabel(row.path);
    const label = resolvedTitle?.trim() || row.label;
    const kind = classifyInsightContentPath(row.path) ?? 'annet';
    const gap = analyzeContentGap({
      path: row.path,
      kind,
      views: row.views,
      coverage,
    });
    return {
      ...row,
      label,
      gap,
      draftEligible: gap.hasGap,
    };
  });
  if (topPages.length > 0 && topPagesSource.status !== 'ready') {
    topPagesSource = sourceReady();
  }

  const rawSearchKeywords = mergeEditorialInsightSearchKeywords(searchContributions);
  const searchKeywords = rawSearchKeywords.map((row) => {
    const keywordKey = row.keyword.toLocaleLowerCase('nb-NO');
    const draftEligible = row.hits >= 8 && !coverage.blogSlugs.has(keywordKey);
    return {
      ...row,
      draftEligible,
      gapSummary: draftEligible
        ? 'Populært søk — mangler tydelig blogg- eller forklaringsside.'
        : undefined,
    };
  });
  if (searchKeywords.length > 0) {
    searchSource = sourceReady();
  } else if (searchSource.status === 'not_configured' && searchContributions.length === 0) {
    searchSource = sourceNotConfigured('Ingen søkedata i perioden');
  }

  const surveysResult = await loadFormbricksAdminSurveys();
  let feedback: EditorialInsightPayload['feedback'] = [];
  if (!surveysResult.configured) {
    formbricksSource = sourceNotConfigured();
  } else if (!surveysResult.ok) {
    formbricksSource = sourceUnavailable(surveysResult.error);
  } else {
    const feedbackResult = await loadFormbricksInsightFeedback(surveysResult.surveys);
    if (!feedbackResult.ok) {
      formbricksSource = sourceUnavailable(feedbackResult.error);
    } else if (feedbackResult.rows.length === 0) {
      formbricksSource = sourceReady();
      feedback = [];
    } else {
      formbricksSource = sourceReady();
      feedback = feedbackResult.rows;
    }
  }

  const readerSignals = await loadAnonymizedReaderSignals();
  for (const row of searchKeywords.slice(0, 10)) {
    readerSignals.push({
      id: `sok:${row.id}`,
      source: 'sok',
      label: row.keyword,
      hits: row.hits,
    });
  }

  const themeResult = await groupInsightThemesHybrid({
    pages: topPages.filter((row) => row.draftEligible),
    searchKeywords: searchKeywords.map((row) => ({ keyword: row.keyword, hits: row.hits })),
    readerSignals,
  });

  const themesWithNews = await enrichInsightThemesWithNewsValue(themeResult.themes);
  const themes = themesWithNews.map((theme) => ({
    ...theme,
    newsValueScore: theme.newsValueScore,
    newsValueRationale: theme.rationale,
    newsValueAiUsed: theme.aiUsed,
  }));

  const formbricksThemesLoad = await loadEditorialInsightFormbricksThemes();
  const formbricksThemeGroups = formbricksThemesLoad.rows.map((row) => ({
    id: row.id,
    title: row.title,
    score: row.answerCount ?? 0,
    suggestedAction: 'Vurder blogg eller avstemning fra Formbricks-tema.',
    relatedPaths: [] as string[],
    relatedKeywords: [] as string[],
    readerSignals: [] as string[],
    groupedBy: row.groupedBy,
  }));
  const formbricksWithNews = await enrichInsightThemesWithNewsValue(formbricksThemeGroups);
  const formbricksThemes = formbricksThemesLoad.rows.map((row, index) => {
    const scored = formbricksWithNews[index];
    return {
      ...row,
      newsValueScore: scored?.newsValueScore,
      newsValueRationale: scored?.rationale,
      newsValueAiUsed: scored?.aiUsed,
    };
  });

  return {
    periodDays,
    generatedAt: new Date().toISOString(),
    sources: {
      topPages: topPagesSource,
      search: searchSource,
      formbricks: formbricksSource,
    },
    topPages,
    searchKeywords,
    feedback,
    readerSignals: readerSignals.slice(0, 32),
    themes,
    themeGrouping: themeResult.aiUsed ? 'ai' : 'deterministic',
    formbricksThemes,
    formbricksThemesConfigured: formbricksThemesLoad.configured,
  };
}