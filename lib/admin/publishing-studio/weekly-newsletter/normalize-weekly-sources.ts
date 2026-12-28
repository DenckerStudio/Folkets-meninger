import type { ChatHearing } from '@/lib/chat/stortinget-tools';
import type {
  WeeklyNewsletterOrdVsHandlingItem,
  WeeklyNewsletterPollSnapshot,
  WeeklyNewsletterSources,
  WeeklyNewsletterVotingHighlight,
} from '@/lib/admin/publishing-studio/weekly-newsletter/types';

export const EMPTY_WEEKLY_NEWSLETTER_SOURCES: WeeklyNewsletterSources = {
  generatedAt: '',
  windowLabel: '',
  ukensSak: null,
  searchInsight: {
    topPages: [],
    topSearches: [],
    whySummary: '',
    whySource: 'deterministic',
  },
  ordVsHandling: null,
  folkMener: null,
  hearings: [],
};

/** Cmd+K / build-html full dokument — ikke vilkårlig manuell HTML som tilfeldig starter med «<». */
export function isGeneratedWeeklyNewsletterHtml(html: string): boolean {
  const trimmed = html.trim();
  if (!/^<!DOCTYPE html/i.test(trimmed)) return false;
  return (
    trimmed.includes('Ukens Folkets Meninger') &&
    trimmed.includes('1. Ukens viktigste sak') &&
    trimmed.includes('2. Hva folk lurte på')
  );
}

function parseUkensSak(raw: unknown): WeeklyNewsletterVotingHighlight | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const issueId = typeof row.issueId === 'string' ? row.issueId.trim() : '';
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const href = typeof row.href === 'string' ? row.href.trim() : '';
  if (!issueId || !title || !href) return null;
  return {
    issueId,
    title,
    href,
    daysLeftLabel: typeof row.daysLeftLabel === 'string' ? row.daysLeftLabel : null,
  };
}

function parseTopPages(raw: unknown): WeeklyNewsletterSources['searchInsight']['topPages'] {
  if (!Array.isArray(raw)) return [];
  const pages: WeeklyNewsletterSources['searchInsight']['topPages'] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const path = typeof row.path === 'string' ? row.path : '';
    const label = typeof row.label === 'string' ? row.label : '';
    const views = typeof row.views === 'number' && Number.isFinite(row.views) ? row.views : null;
    if (!path || !label || views === null) continue;
    pages.push({ path, label, views });
  }
  return pages;
}

function parseTopSearches(raw: unknown): WeeklyNewsletterSources['searchInsight']['topSearches'] {
  if (!Array.isArray(raw)) return [];
  const searches: WeeklyNewsletterSources['searchInsight']['topSearches'] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const query = typeof row.query === 'string' ? row.query.trim() : '';
    const count = typeof row.count === 'number' && Number.isFinite(row.count) ? row.count : null;
    if (!query || count === null) continue;
    searches.push({ query, count });
  }
  return searches;
}

function parseOrdVsHandling(raw: unknown): WeeklyNewsletterOrdVsHandlingItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const issueId = typeof row.issueId === 'string' ? row.issueId.trim() : '';
  if (!title || !issueId) return null;
  return {
    title,
    issueId,
    statementDate: typeof row.statementDate === 'string' ? row.statementDate : '',
    statementSummary: typeof row.statementSummary === 'string' ? row.statementSummary : '',
    sourceUrl: typeof row.sourceUrl === 'string' ? row.sourceUrl : '',
    voteDate: typeof row.voteDate === 'string' ? row.voteDate : '',
  };
}

function parseFolkMener(raw: unknown): WeeklyNewsletterPollSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const issueId = typeof row.issueId === 'string' ? row.issueId.trim() : '';
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  const href = typeof row.href === 'string' ? row.href.trim() : '';
  if (!issueId || !title || !href) return null;
  const numOrNull = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? value : null;
  return {
    issueId,
    title,
    href,
    jaPercent: numOrNull(row.jaPercent),
    neiPercent: numOrNull(row.neiPercent),
    blankPercent: numOrNull(row.blankPercent),
    totalVotes: numOrNull(row.totalVotes),
    disclaimer: typeof row.disclaimer === 'string' ? row.disclaimer : '',
  };
}

function parseHearings(raw: unknown): ChatHearing[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((entry): entry is ChatHearing => {
    return Boolean(entry && typeof entry === 'object');
  });
}

/** Fyller inn manglende felter — trygg for `{}`, n8n-delvise kilder og eldre rader. */
export function normalizeWeeklySources(raw: unknown): WeeklyNewsletterSources {
  const empty = EMPTY_WEEKLY_NEWSLETTER_SOURCES;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...empty,
      searchInsight: { ...empty.searchInsight },
    };
  }

  const row = raw as Record<string, unknown>;
  const searchRaw =
    row.searchInsight && typeof row.searchInsight === 'object' && !Array.isArray(row.searchInsight)
      ? (row.searchInsight as Record<string, unknown>)
      : null;

  const whySource: WeeklyNewsletterSources['searchInsight']['whySource'] =
    searchRaw?.whySource === 'ai' ? 'ai' : 'deterministic';

  return {
    generatedAt: typeof row.generatedAt === 'string' ? row.generatedAt : '',
    windowLabel: typeof row.windowLabel === 'string' ? row.windowLabel : '',
    ukensSak: parseUkensSak(row.ukensSak),
    searchInsight: {
      topPages: parseTopPages(searchRaw?.topPages),
      topSearches: parseTopSearches(searchRaw?.topSearches),
      whySummary:
        typeof searchRaw?.whySummary === 'string'
          ? searchRaw.whySummary
          : empty.searchInsight.whySummary,
      whySource,
    },
    ordVsHandling: parseOrdVsHandling(row.ordVsHandling),
    folkMener: parseFolkMener(row.folkMener),
    hearings: parseHearings(row.hearings),
  };
}

/** Lagret JSON fra DB: null når tom/ugyldig, ellers normalisert komplett struktur. */
export function parseWeeklySourcesFromStorage(raw: unknown): WeeklyNewsletterSources | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (Object.keys(raw as object).length === 0) return null;
  return normalizeWeeklySources(raw);
}