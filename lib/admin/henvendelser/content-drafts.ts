import 'server-only';

import {
  findPendingFormbricksPollSuggestionBySurveyId,
  insertFormbricksPollSuggestion,
} from '@/lib/admin/formbricks/poll-suggestions.server';
import { createBlogDraft } from '@/lib/blog/service';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import type { SiteFeedbackAdminRow } from '@/lib/admin/site-feedback/types';
import { siteFeedbackCategoryLabel } from '@/lib/admin/site-feedback/constants';
import { isPersonvernSiteFeedbackCategory } from '@/lib/admin/site-feedback/personvern-henvendelse';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';

export type SiteFeedbackDraftKind = 'blog' | 'poll';

const pollDraftGate = new Map<string, Promise<void>>();

function siteFeedbackSurveyId(feedbackId: string): string {
  return `site-feedback:${feedbackId}`;
}

async function withPollDraftLock<T>(surveyId: string, fn: () => Promise<T>): Promise<T> {
  const previous = pollDraftGate.get(surveyId) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => gate);
  pollDraftGate.set(surveyId, chained);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (pollDraftGate.get(surveyId) === chained) {
      pollDraftGate.delete(surveyId);
    }
  }
}

export type SiteFeedbackDraftResult =
  | { ok: true; kind: SiteFeedbackDraftKind; adminUrl: string; godkjenningUrl: string }
  | { ok: false; status: number; error: string };

function slugify(value: string): string {
  return value
    .toLocaleLowerCase('nb-NO')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function titleFromInnspill(row: SiteFeedbackAdminRow): string {
  const firstLine = row.message.trim().split(/\n/)[0]?.trim() ?? '';
  if (firstLine.length >= 8) return firstLine.slice(0, 120);
  return `Innspill: ${siteFeedbackCategoryLabel(row.category)}`;
}

function questionFromInnspill(row: SiteFeedbackAdminRow): string {
  const line = row.message.trim().split(/\n/)[0]?.trim() ?? '';
  const base = line.endsWith('?') ? line : `${line}?`;
  return base.slice(0, 200);
}

export async function createDraftFromSiteFeedback(args: {
  row: SiteFeedbackAdminRow;
  kind: SiteFeedbackDraftKind;
  adminUserId: string;
}): Promise<SiteFeedbackDraftResult> {
  const { row, kind, adminUserId } = args;

  if (isPersonvernSiteFeedbackCategory(row.category)) {
    return {
      ok: false,
      status: 403,
      error: 'Utkast fra personvernhenvendelser er ikke tillatt.',
    };
  }

  const title = titleFromInnspill(row);
  const summary = row.message.trim().slice(0, 2000);

  if (kind === 'blog') {
    if (isHenvendelserE2eMode()) {
      return {
        ok: true,
        kind: 'blog',
        adminUrl: '/e2e/henvendelser',
        godkjenningUrl: godkjenningHref('blogginnlegg'),
      };
    }

    const slug = `innspill-${slugify(title) || 'utkast'}-${row.id.slice(0, 8)}`.slice(0, 80);
    const body = [
      `# ${title}`,
      '',
      `Basert på innspill fra kontaktskjemaet (${siteFeedbackCategoryLabel(row.category)}).`,
      '',
      row.message.trim(),
      '',
      '_Utkast opprettet fra Henvendelser i fm-admin. Ikke publisert automatisk._',
    ].join('\n');

    const result = await createBlogDraft({
      slug,
      title,
      excerpt: summary.slice(0, 280),
      body_md: body,
      category: 'forklart',
      source_event: `site_feedback:${row.id}`,
      review_note: 'Utkast fra innspill. Krever manuell gjennomgang i utkastkø.',
      suggested_tags: ['innspill', row.category],
    });

    if (!result.ok) {
      return { ok: false, status: result.status, error: result.error };
    }

    return {
      ok: true,
      kind: 'blog',
      adminUrl: result.adminUrl,
      godkjenningUrl: godkjenningHref('blogginnlegg'),
    };
  }

  const surveyId = siteFeedbackSurveyId(row.id);

  return withPollDraftLock(surveyId, async () => {
    const existingId = await findPendingFormbricksPollSuggestionBySurveyId(surveyId);
    if (existingId) {
      return {
        ok: true,
        kind: 'poll',
        adminUrl: godkjenningHref('avstemningsutkast', { id: existingId }),
        godkjenningUrl: godkjenningHref('avstemningsutkast'),
      };
    }

    const question = questionFromInnspill(row);
    const pollResult = await insertFormbricksPollSuggestion({
      surveyId,
      surveyName: 'Innspill fra nettsiden',
      suggestedQuestion: question,
      responseSampleCount: 1,
      theme: {
        title,
        summary,
        exampleQuotes: [],
      },
      adminUserId,
    });

    if (!pollResult.ok) {
      return { ok: false, status: pollResult.status, error: pollResult.error };
    }

    return {
      ok: true,
      kind: 'poll',
      adminUrl: godkjenningHref('avstemningsutkast', { id: pollResult.id }),
      godkjenningUrl: godkjenningHref('avstemningsutkast'),
    };
  });
}