import { createBlogDraft } from '@/lib/blog/service';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import { buildEditorialInsightDraftPrefill } from '@/lib/admin/editorial-insight/draft-prefill';
import { formatEditorialInsightDraftTemplate } from '@/lib/admin/editorial-insight/draft-template';
import { parseEditorialInsightPeriodDays } from '@/lib/admin/editorial-insight/period';
import type {
  EditorialInsightDraftKind,
  EditorialInsightFeedbackRow,
  EditorialInsightSearchRow,
  EditorialInsightTopPageRow,
} from '@/lib/admin/editorial-insight/types';

export type EditorialInsightDraftRequest = {
  kind: EditorialInsightDraftKind;
  periodDays: number;
  page?: EditorialInsightTopPageRow;
  search?: EditorialInsightSearchRow;
  feedback?: EditorialInsightFeedbackRow;
};

export function parseEditorialInsightDraftRequest(
  body: unknown,
): EditorialInsightDraftRequest | null {
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  const kind = record.kind;
  if (kind !== 'page' && kind !== 'search' && kind !== 'feedback') return null;
  const periodDays = parseEditorialInsightPeriodDays(String(record.periodDays ?? '30'));

  if (kind === 'page') {
    const page = record.page;
    if (!page || typeof page !== 'object') return null;
    const p = page as Record<string, unknown>;
    const path = typeof p.path === 'string' ? p.path : '';
    const id = typeof p.id === 'string' ? p.id : '';
    const label = typeof p.label === 'string' ? p.label : '';
    const views = typeof p.views === 'number' ? p.views : 0;
    if (!path || !id) return null;
    return {
      kind,
      periodDays,
      page: {
        id,
        path,
        label: label || path,
        views,
        sources: Array.isArray(p.sources)
          ? (p.sources.filter((s) => s === 'rybbit' || s === 'umami' || s === 'supabase') as Array<
              'rybbit' | 'umami' | 'supabase'
            >)
          : [],
      },
    };
  }

  if (kind === 'search') {
    const search = record.search;
    if (!search || typeof search !== 'object') return null;
    const s = search as Record<string, unknown>;
    const keyword = typeof s.keyword === 'string' ? s.keyword : '';
    const id = typeof s.id === 'string' ? s.id : '';
    const hits = typeof s.hits === 'number' ? s.hits : 0;
    const source = s.source;
    if (!keyword || !id) return null;
    if (source !== 'rybbit' && source !== 'umami' && source !== 'supabase') return null;
    return {
      kind,
      periodDays,
      search: { id, keyword, hits, source },
    };
  }

  const feedback = record.feedback;
  if (!feedback || typeof feedback !== 'object') return null;
  const f = feedback as Record<string, unknown>;
  const id = typeof f.id === 'string' ? f.id : '';
  const surveyId = typeof f.surveyId === 'string' ? f.surveyId : '';
  const surveyName = typeof f.surveyName === 'string' ? f.surveyName : '';
  const createdAt = typeof f.createdAt === 'string' ? f.createdAt : '';
  const excerpt = typeof f.excerpt === 'string' ? f.excerpt : '';
  if (!id || !surveyId || !excerpt) return null;
  return {
    kind,
    periodDays,
    feedback: {
      id,
      surveyId,
      surveyName: surveyName || 'Undersøkelse',
      createdAt,
      excerpt,
      actionLabel:
        typeof f.actionLabel === 'string' ? f.actionLabel : f.actionLabel === null ? null : null,
      pageUrl: typeof f.pageUrl === 'string' ? f.pageUrl : f.pageUrl === null ? null : null,
    },
  };
}

export async function createEditorialInsightDraft(
  request: EditorialInsightDraftRequest,
): Promise<
  | {
      mode: 'cms';
      draft: { id: string; slug: string; adminUrl: string; created: boolean };
    }
  | { mode: 'template'; template: string; prefill: ReturnType<typeof buildEditorialInsightDraftPrefill> }
> {
  const prefill = buildEditorialInsightDraftPrefill({
    kind: request.kind,
    periodDays: request.periodDays,
    page: request.page,
    search: request.search,
    feedback: request.feedback,
  });

  if (!isCmsConfigured()) {
    return {
      mode: 'template',
      template: formatEditorialInsightDraftTemplate(prefill),
      prefill,
    };
  }

  const result = await createBlogDraft({
    slug: prefill.slug,
    title: prefill.title,
    excerpt: prefill.excerpt,
    body_md: prefill.body_md,
    category: 'forklart',
    source_event: prefill.source_event,
    review_note: prefill.review_note,
    suggested_tags: prefill.suggested_tags,
  });

  if (!result.ok) {
    return {
      mode: 'template',
      template: formatEditorialInsightDraftTemplate(prefill),
      prefill,
    };
  }

  return {
    mode: 'cms',
    draft: {
      id: result.id,
      slug: result.slug,
      adminUrl: result.adminUrl,
      created: result.created,
    },
  };
}