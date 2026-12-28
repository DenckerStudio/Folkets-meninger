import 'server-only';

import { godkjenningHref } from '@/lib/admin/hub-routes';
import { buildEditorialInsightDraftPrefill } from '@/lib/admin/editorial-insight/draft-prefill';
import { formatEditorialInsightDraftTemplate } from '@/lib/admin/editorial-insight/draft-template';
import { buildEditorialInsightFactReceipt } from '@/lib/admin/editorial-insight/internal-fact-receipt';
import { isEditorialInsight2cE2eMode } from '@/lib/admin/editorial-insight/e2e-mode';
import {
  e2eRecordInsightDraft,
  e2eFindInsightDraft,
} from '@/lib/admin/editorial-insight/e2e-draft-store';
import type { EditorialInsightDraftKind } from '@/lib/admin/editorial-insight/types';
import type { FormbricksFreeTextTheme } from '@/lib/admin/formbricks/types';
import { createFormbricksPublishingStudioBlogDraft } from '@/lib/admin/formbricks/content-drafts';
import {
  findPendingFormbricksPollSuggestionBySurveyId,
  insertFormbricksPollSuggestion,
} from '@/lib/admin/formbricks/poll-suggestions.server';
import { parseEditorialInsightDraftRequest } from '@/lib/admin/editorial-insight/draft-api';
import {
  createAutoSomeDraftIfAbsent,
  hasActiveSomeDraftFingerprint,
} from '@/lib/admin/publishing-studio/service';
import { publiseringsstudioSomeDraftHref } from '@/lib/admin/publishing-studio/navigation';
import { editorialQueueItemKey } from '@/lib/admin/redaksjonspult/types';
import { createBlogDraft } from '@/lib/blog/service';
import { isCmsConfigured } from '@/lib/cms/payload-client';
import { normalizeBlogSlug } from '@/lib/blog/slug';

import type { InsightQuickDraftChannel } from '@/lib/admin/editorial-insight/types';

export type { InsightQuickDraftChannel };

export type InsightQuickDraftSource =
  | { kind: EditorialInsightDraftKind; referenceId: string }
  | { kind: 'theme'; themeId: string; title: string; summary?: string }
  | {
      kind: 'formbricks_theme';
      surveyId: string;
      surveyName: string;
      theme: FormbricksFreeTextTheme;
    };

export type InsightQuickDraftRequest = {
  channel: InsightQuickDraftChannel;
  periodDays: number;
  source: InsightQuickDraftSource;
  page?: import('@/lib/admin/editorial-insight/types').EditorialInsightTopPageRow;
  search?: import('@/lib/admin/editorial-insight/types').EditorialInsightSearchRow;
  feedback?: import('@/lib/admin/editorial-insight/types').EditorialInsightFeedbackRow;
};

const pollGate = new Map<string, Promise<void>>();

async function withPollLock<T>(surveyId: string, fn: () => Promise<T>): Promise<T> {
  const previous = pollGate.get(surveyId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => gate);
  pollGate.set(surveyId, chained);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (pollGate.get(surveyId) === chained) {
      pollGate.delete(surveyId);
    }
  }
}

function stableBlogSlug(prefix: string, referenceId: string): string {
  const raw = `${prefix}-${referenceId}`.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
  return normalizeBlogSlug(raw.slice(0, 80));
}

function fingerprintFor(channel: InsightQuickDraftChannel, sourceKey: string): string {
  return `innsikt:${sourceKey}:${channel}`;
}

function someDraftResultLinks(draftId: string): { godkjenningUrl: string; adminUrl: string } {
  const key = editorialQueueItemKey('some-utkast', draftId);
  return {
    godkjenningUrl: godkjenningHref('publisering', { item: key }),
    adminUrl: publiseringsstudioSomeDraftHref(draftId),
  };
}

function surveyIdForPoll(source: InsightQuickDraftSource): string {
  switch (source.kind) {
    case 'page':
      return `innsikt-page:${source.referenceId}`;
    case 'search':
      return `innsikt-search:${source.referenceId}`;
    case 'feedback':
      return `innsikt-feedback:${source.referenceId}`;
    case 'theme':
      return `innsikt-theme:${source.themeId}`;
    case 'formbricks_theme':
      return `innsikt-formbricks:${source.surveyId}:${source.theme.title.slice(0, 40)}`;
    default: {
      const _exhaustive: never = source;
      return _exhaustive;
    }
  }
}

function sourceKey(source: InsightQuickDraftSource): string {
  switch (source.kind) {
    case 'theme':
      return `theme:${source.themeId}`;
    case 'formbricks_theme':
      return `formbricks:${source.surveyId}:${normalizeBlogSlug(source.theme.title)}`;
    default:
      return `${source.kind}:${source.referenceId}`;
  }
}

export type InsightQuickDraftResult =
  | {
      ok: true;
      channel: InsightQuickDraftChannel;
      created: boolean;
      godkjenningUrl: string;
      adminUrl?: string;
      message: string;
    }
  | { ok: false; status: number; error: string };

export function parseInsightQuickDraftBody(body: unknown): InsightQuickDraftRequest | null {
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  const channel = record.channel;
  if (channel !== 'blog' && channel !== 'some' && channel !== 'poll') return null;

  const sourceRaw = record.source;
  if (!sourceRaw || typeof sourceRaw !== 'object') return null;
  const s = sourceRaw as Record<string, unknown>;
  const kind = s.kind;

  let source: InsightQuickDraftSource | null = null;
  if (kind === 'theme') {
    const themeId = typeof s.themeId === 'string' ? s.themeId : '';
    const title = typeof s.title === 'string' ? s.title : '';
    if (!themeId || !title) return null;
    source = {
      kind: 'theme',
      themeId,
      title,
      summary: typeof s.summary === 'string' ? s.summary : undefined,
    };
  } else if (kind === 'formbricks_theme') {
    const surveyId = typeof s.surveyId === 'string' ? s.surveyId : '';
    const surveyName = typeof s.surveyName === 'string' ? s.surveyName : '';
    const theme = s.theme;
    if (!surveyId || !theme || typeof theme !== 'object') return null;
    const t = theme as Record<string, unknown>;
    const title = typeof t.title === 'string' ? t.title : '';
    const summary = typeof t.summary === 'string' ? t.summary : '';
    source = {
      kind: 'formbricks_theme',
      surveyId,
      surveyName: surveyName || 'Undersøkelse',
      theme: {
        title,
        summary,
        exampleQuotes: Array.isArray(t.exampleQuotes)
          ? t.exampleQuotes.filter((q): q is string => typeof q === 'string')
          : [],
      },
    };
  } else if (kind === 'page' || kind === 'search' || kind === 'feedback') {
    const referenceId = typeof s.referenceId === 'string' ? s.referenceId : '';
    if (!referenceId) return null;
    source = { kind, referenceId };
  }

  if (!source) return null;

  const periodDays = typeof record.periodDays === 'number' ? record.periodDays : 30;

  const base: InsightQuickDraftRequest = { channel, periodDays, source };

  if (source.kind === 'page' || source.kind === 'search' || source.kind === 'feedback') {
    const parsed = parseEditorialInsightDraftRequest({
      kind: source.kind,
      periodDays,
      page: record.page,
      search: record.search,
      feedback: record.feedback,
    });
    if (!parsed) return null;
    return {
      ...base,
      page: parsed.page,
      search: parsed.search,
      feedback: parsed.feedback,
    };
  }

  return base;
}

export async function createInsightQuickDraft(args: {
  request: InsightQuickDraftRequest;
  adminUserId: string;
}): Promise<InsightQuickDraftResult> {
  const { request, adminUserId } = args;
  const key = sourceKey(request.source);
  const nowIso = new Date().toISOString();

  if (isEditorialInsight2cE2eMode()) {
    const existing = e2eFindInsightDraft(key, request.channel);
    if (existing) {
      return {
        ok: true,
        channel: request.channel,
        created: false,
        godkjenningUrl: existing.godkjenningUrl,
        message: 'Utkastet finnes allerede i utkastkøen.',
      };
    }
    const recorded = e2eRecordInsightDraft({ key, channel: request.channel });
    return {
      ok: true,
      channel: request.channel,
      created: true,
      godkjenningUrl: recorded.godkjenningUrl,
      message: 'Utkast lagt i utkastkøen (E2E).',
    };
  }

  if (request.channel === 'blog') {
    if (request.source.kind === 'formbricks_theme') {
      const result = await createFormbricksPublishingStudioBlogDraft({
        surveyId: request.source.surveyId,
        surveyName: request.source.surveyName,
        theme: request.source.theme,
      });
      if (!result.ok) {
        return { ok: false, status: result.status, error: result.error };
      }
      return {
        ok: true,
        channel: 'blog',
        created: result.created,
        godkjenningUrl: godkjenningHref('blogginnlegg'),
        adminUrl: result.adminUrl,
        message: result.created
          ? 'Bloggutkast lagt i utkastkøen.'
          : 'Bloggutkastet fantes allerede — åpne i godkjenning.',
      };
    }

    if (request.source.kind === 'theme') {
      const theme = request.source;
      if (!isCmsConfigured()) {
        return { ok: false, status: 503, error: 'CMS er ikke tilgjengelig.' };
      }
      const slug = stableBlogSlug('innsikt-tema', theme.themeId);
      const title = `Folk lurer på: ${theme.title}`;
      const body = [
        '## Bakgrunn',
        '',
        theme.summary ?? theme.title,
        '',
        '_Utkast fra redaksjonsinnsikt (tema). Ikke publisert automatisk._',
      ].join('\n');
      const fact = buildEditorialInsightFactReceipt({
        source: 'theme',
        sourceId: theme.themeId,
        periodDays: request.periodDays,
        deterministic: { title: theme.title, score_bucket: theme.title },
        generatedAt: nowIso,
      });
      const result = await createBlogDraft({
        slug,
        title,
        excerpt: (theme.summary ?? theme.title).slice(0, 280),
        body_md: body,
        category: 'forklart',
        source_event: `editorial_insight:theme:${theme.themeId}`,
        review_note: 'Utkast fra redaksjonsinnsikt (tema).',
        suggested_tags: ['innsikt', 'tema'],
        fact_receipt: fact,
      });
      if (!result.ok) {
        return { ok: false, status: result.status, error: result.error };
      }
      return {
        ok: true,
        channel: 'blog',
        created: result.created,
        godkjenningUrl: godkjenningHref('blogginnlegg'),
        adminUrl: result.adminUrl,
        message: result.created ? 'Bloggutkast lagt i utkastkøen.' : 'Bloggutkastet fantes allerede.',
      };
    }

    if (
      request.source.kind !== 'page' &&
      request.source.kind !== 'search' &&
      request.source.kind !== 'feedback'
    ) {
      return { ok: false, status: 400, error: 'Ugyldig kilde for bloggutkast.' };
    }

    const parsedKind = request.source.kind;
    const prefill = buildEditorialInsightDraftPrefill({
      kind: parsedKind,
      periodDays: request.periodDays,
      page: request.page,
      search: request.search,
      feedback: request.feedback,
    });
    const slug = stableBlogSlug(`innsikt-${parsedKind}`, request.source.referenceId);
    const fact = buildEditorialInsightFactReceipt({
      source: parsedKind,
      sourceId: request.source.referenceId,
      periodDays: request.periodDays,
      deterministic: {
        views:
          request.page?.views ??
          request.search?.hits ??
          (request.feedback ? 1 : 0),
      },
      generatedAt: nowIso,
    });

    if (!isCmsConfigured()) {
      return {
        ok: false,
        status: 503,
        error: 'CMS er ikke tilgjengelig. Mal kan ikke brukes fra ett-klikks utkast.',
      };
    }

    const result = await createBlogDraft({
      ...prefill,
      slug,
      source_event: prefill.source_event,
      fact_receipt: fact,
    });
    if (!result.ok) {
      return { ok: false, status: result.status, error: result.error };
    }
    return {
      ok: true,
      channel: 'blog',
      created: result.created,
      godkjenningUrl: godkjenningHref('blogginnlegg'),
      adminUrl: result.adminUrl,
      message: result.created ? 'Bloggutkast lagt i utkastkøen.' : 'Bloggutkastet fantes allerede.',
    };
  }

  if (request.channel === 'some') {
    const fp = fingerprintFor('some', key);
    const dedup = await hasActiveSomeDraftFingerprint('bluesky', fp);
    if (dedup.exists) {
      return {
        ok: true,
        channel: 'some',
        created: false,
        godkjenningUrl: godkjenningHref('alle'),
        message: 'SoMe-utkastet finnes allerede i utkastkøen.',
      };
    }

    let title = 'Redaksjonell innsikt';
    let linkUrl: string | null = null;
    if (request.source.kind === 'theme') {
      title = request.source.title;
    } else if (request.source.kind === 'formbricks_theme') {
      title = request.source.theme.title;
    } else if (request.page) {
      title = request.page.label;
      linkUrl = request.page.path.startsWith('http') ? request.page.path : `https://www.folkets-meninger.no${request.page.path}`;
    } else if (request.search) {
      title = request.search.keyword;
    } else if (request.feedback) {
      title = request.feedback.surveyName;
    }

    const body = `Vi ser økt interesse for «${title}» — mer forklaring kommer på bloggen. (Utkast, ikke publisert.)`;
    const fact = buildEditorialInsightFactReceipt({
      source: request.source.kind,
      sourceId:
        request.source.kind === 'theme' || request.source.kind === 'formbricks_theme'
          ? 'theme'
          : request.source.referenceId,
      periodDays: request.periodDays,
      deterministic: { title },
      generatedAt: nowIso,
    });

    const inserted = await createAutoSomeDraftIfAbsent(
      {
        channel: 'bluesky',
        body_text: body,
        link_url: linkUrl,
        hashtags: ['folketsmeninger', 'innsikt'],
        related_kind: 'editorial_insight',
        related_id: key,
        related_title: title,
        generation_fingerprint: fp,
        auto_source_kind: 'editorial_insight',
        internal_fact_receipt: {
          schema: 'fm-admin-editorial-insight-fact-receipt-v1',
          text: fact,
        },
      },
      adminUserId,
    );

    if (inserted.status === 'duplicate') {
      const links = inserted.draft
        ? someDraftResultLinks(inserted.draft.id)
        : { godkjenningUrl: godkjenningHref('alle'), adminUrl: undefined };
      return {
        ok: true,
        channel: 'some',
        created: false,
        godkjenningUrl: links.godkjenningUrl,
        adminUrl: links.adminUrl,
        message: 'SoMe-utkastet finnes allerede.',
      };
    }
    if (inserted.status === 'error' || !inserted.draft) {
      return {
        ok: false,
        status: 503,
        error: inserted.error ?? 'Kunne ikke lagre SoMe-utkast.',
      };
    }
    const links = someDraftResultLinks(inserted.draft.id);
    return {
      ok: true,
      channel: 'some',
      created: true,
      godkjenningUrl: links.godkjenningUrl,
      adminUrl: links.adminUrl,
      message: 'SoMe-utkast lagt i utkastkøen.',
    };
  }

  const surveyId = surveyIdForPoll(request.source);
  return withPollLock(surveyId, async () => {
    const existingId = await findPendingFormbricksPollSuggestionBySurveyId(surveyId);
    if (existingId) {
      return {
        ok: true,
        channel: 'poll',
        created: false,
        godkjenningUrl: godkjenningHref('avstemningsutkast', { id: existingId }),
        message: 'Avstemningsutkastet finnes allerede i utkastkøen.',
      };
    }

    let title = 'Folk lurer på';
    let question = 'Hva mener du om dette?';
    let summary = 'Forslag fra redaksjonsinnsikt.';
    if (request.source.kind === 'theme') {
      title = request.source.title;
      question = `Hva mener du om ${request.source.title.toLocaleLowerCase('nb-NO')}?`;
      summary = request.source.summary ?? request.source.title;
    } else if (request.source.kind === 'formbricks_theme') {
      title = request.source.theme.title;
      question = `Stemmer du med at ${request.source.theme.title.toLocaleLowerCase('nb-NO')}?`;
      summary = request.source.theme.summary;
    } else if (request.search) {
      title = `Søk: ${request.search.keyword}`;
      question = `Er det viktig for deg at vi dekker «${request.search.keyword}» tydeligere?`;
      summary = `Populært søk (${request.search.hits} treff).`;
    } else if (request.page) {
      title = request.page.label;
      question = `Burde Stortinget prioritere mer politikk om ${request.page.label.toLocaleLowerCase('nb-NO')}?`;
      summary = `Mange lesere på ${request.page.path}.`;
    } else if (request.feedback) {
      title = request.feedback.surveyName;
      question = request.feedback.excerpt.endsWith('?')
        ? request.feedback.excerpt
        : `${request.feedback.excerpt}?`;
      summary = request.feedback.excerpt;
    }

    const pollResult = await insertFormbricksPollSuggestion({
      surveyId,
      surveyName: 'Redaksjonsinnsikt',
      suggestedQuestion: question.slice(0, 200),
      responseSampleCount: 1,
      theme: {
        title: title.slice(0, 200),
        summary: summary.slice(0, 2000),
        exampleQuotes: [],
      },
      adminUserId,
    });

    if (!pollResult.ok) {
      return { ok: false, status: pollResult.status, error: pollResult.error };
    }

    return {
      ok: true,
      channel: 'poll',
      created: true,
      godkjenningUrl: godkjenningHref('avstemningsutkast', { id: pollResult.id }),
      message: 'Avstemningsforslag lagt i utkastkøen. Ingen avstemning er opprettet ennå.',
    };
  });
}

export function insightQuickDraftTemplateFallback(
  request: InsightQuickDraftRequest,
): string | null {
  if (request.channel !== 'blog') return null;
  if (
    request.source.kind !== 'page' &&
    request.source.kind !== 'search' &&
    request.source.kind !== 'feedback'
  ) {
    return null;
  }
  const prefill = buildEditorialInsightDraftPrefill({
    kind: request.source.kind,
    periodDays: request.periodDays,
    page: request.page,
    search: request.search,
    feedback: request.feedback,
  });
  return formatEditorialInsightDraftTemplate(prefill);
}