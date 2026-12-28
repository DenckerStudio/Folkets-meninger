import type { EditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';

export type EditorialInsightSourceState =
  | { status: 'ready' }
  | { status: 'not_configured'; message: string }
  | { status: 'unavailable'; message: string };

export type EditorialInsightContentGap = {
  hasGap: boolean;
  summary: string;
  reasons: string[];
};

export type EditorialInsightTopPageRow = {
  id: string;
  path: string;
  label: string;
  views: number;
  sources: Array<'rybbit' | 'umami' | 'supabase'>;
  gap?: EditorialInsightContentGap;
  draftEligible?: boolean;
};

export type EditorialInsightReaderSignal = {
  id: string;
  source: 'innspill' | 'sok' | 'mening' | 'begrep';
  label: string;
  hits: number;
  pagePath?: string | null;
};

export type EditorialInsightThemeGroup = {
  id: string;
  title: string;
  score: number;
  suggestedAction: string;
  relatedPaths: string[];
  relatedKeywords: string[];
  readerSignals: string[];
  groupedBy: 'deterministic' | 'ai';
  newsValueScore?: number;
  newsValueRationale?: string;
  newsValueAiUsed?: boolean;
};

export type EditorialInsightFormbricksThemeRow = {
  id: string;
  title: string;
  summary: string;
  groupedBy: 'deterministic' | 'ai';
  /** Kun satt når vi har et eksakt antall (ikke gjettes). */
  answerCount?: number;
  newsValueScore?: number;
  newsValueAiUsed?: boolean;
  newsValueRationale?: string;
};

export type EditorialInsightSearchRow = {
  id: string;
  keyword: string;
  hits: number;
  source: 'rybbit' | 'umami' | 'supabase';
  draftEligible?: boolean;
  gapSummary?: string;
};

export type EditorialInsightFeedbackRow = {
  id: string;
  surveyId: string;
  surveyName: string;
  createdAt: string;
  excerpt: string;
  actionLabel: string | null;
  pageUrl: string | null;
};

export type EditorialInsightPayload = {
  periodDays: EditorialInsightPeriodDays;
  generatedAt: string;
  sources: {
    topPages: EditorialInsightSourceState;
    search: EditorialInsightSourceState;
    formbricks: EditorialInsightSourceState;
  };
  topPages: EditorialInsightTopPageRow[];
  searchKeywords: EditorialInsightSearchRow[];
  feedback: EditorialInsightFeedbackRow[];
  readerSignals: EditorialInsightReaderSignal[];
  themes: EditorialInsightThemeGroup[];
  themeGrouping: 'ai' | 'deterministic';
  formbricksThemes: EditorialInsightFormbricksThemeRow[];
  formbricksThemesConfigured: boolean;
};

export type EditorialInsightDraftKind = 'page' | 'search' | 'feedback';

export type InsightQuickDraftChannel = 'blog' | 'some' | 'poll';

export type EditorialInsightDraftPrefill = {
  kind: EditorialInsightDraftKind;
  title: string;
  slug: string;
  excerpt: string;
  body_md: string;
  source_event: string;
  review_note: string;
  suggested_tags: string[];
};