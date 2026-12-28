import 'server-only';

import { buildEditorialInsightFactReceipt } from '@/lib/admin/editorial-insight/internal-fact-receipt';
import { createBlogDraft } from '@/lib/blog/service';
import type { FormbricksFreeTextTheme } from '@/lib/admin/formbricks/types';

export type FormbricksContentDraftInput = {
  surveyId: string;
  surveyName: string;
  theme: FormbricksFreeTextTheme;
};

export type FormbricksContentDraftResult =
  | { ok: true; kind: 'blog'; adminUrl: string; created: boolean }
  | { ok: false; status: number; error: string };

function slugify(value: string): string {
  return value
    .toLocaleLowerCase('nb-NO')
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export async function createFormbricksPublishingStudioBlogDraft(
  input: FormbricksContentDraftInput,
): Promise<FormbricksContentDraftResult> {
  const slugBase = slugify(input.theme.title) || slugify(input.surveyName) || 'formbricks';
  const slug = `formbricks-${slugBase}-${Date.now().toString(36)}`.slice(0, 80);

  const body = [
    `# ${input.theme.title}`,
    '',
    `Basert på anonyme svar i Formbricks-undersøkelsen «${input.surveyName}».`,
    '',
    input.theme.summary,
    '',
    '_Utkast generert i fm-admin. Ikke publisert automatisk._',
  ]
    .join('\n');

  const generatedAt = new Date().toISOString();
  const factReceipt = buildEditorialInsightFactReceipt({
    source: 'formbricks_theme',
    sourceId: `${input.surveyId}:${input.theme.title}`,
    periodDays: 30,
    deterministic: { surveyName: input.surveyName, themeTitle: input.theme.title },
    generatedAt,
  });

  const result = await createBlogDraft({
    slug,
    title: input.theme.title,
    excerpt: input.theme.summary.slice(0, 280),
    body_md: body,
    category: 'forklart',
    source_event: `formbricks:${input.surveyId}`,
    review_note: 'Utkast fra Formbricks (Hva lurer folk på?). Krever manuell gjennomgang.',
    suggested_tags: ['formbricks', 'redaksjonsinnsikt'],
    fact_receipt: factReceipt,
  });

  if (!result.ok) {
    return { ok: false, status: result.status, error: result.error };
  }

  return {
    ok: true,
    kind: 'blog',
    adminUrl: result.adminUrl,
    created: result.created,
  };
}