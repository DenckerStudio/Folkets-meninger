import 'server-only';

import { insertFormbricksPollSuggestion } from '@/lib/admin/formbricks/poll-suggestions.server';
import { createBlogDraft } from '@/lib/blog/service';
import { godkjenningHref } from '@/lib/admin/hub-routes';
import type { SiteFeedbackAdminRow } from '@/lib/admin/site-feedback/types';
import { siteFeedbackCategoryLabel } from '@/lib/admin/site-feedback/constants';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';

export type SiteFeedbackDraftKind = 'blog' | 'poll';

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

  const question = questionFromInnspill(row);
  const pollResult = await insertFormbricksPollSuggestion({
    surveyId: `site-feedback:${row.id}`,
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
}