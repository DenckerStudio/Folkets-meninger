import type { EditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';

export type EditorialInsightSourceState =
  | { status: 'ready' }
  | { status: 'not_configured'; message: string }
  | { status: 'unavailable'; message: string };

export type EditorialInsightTopPageRow = {
  id: string;
  path: string;
  label: string;
  views: number;
  sources: Array<'rybbit' | 'umami' | 'supabase'>;
};

export type EditorialInsightSearchRow = {
  id: string;
  keyword: string;
  hits: number;
  source: 'rybbit' | 'umami' | 'supabase';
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
};

export type EditorialInsightDraftKind = 'page' | 'search' | 'feedback';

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