import type { PublishedIssueTranslation, SakSprak } from '@/lib/issue-translations/types';

export type IssueTranslationDbRow = {
  lang: string;
  title?: string | null;
  summary?: string | null;
  published?: boolean;
};

function parseLang(value: string): SakSprak | null {
  if (value === 'nb' || value === 'nn') return value;
  return null;
}

function toPublishedRow(lang: SakSprak, row: IssueTranslationDbRow): PublishedIssueTranslation {
  return {
    lang,
    title: typeof row.title === 'string' ? row.title : null,
    summary: typeof row.summary === 'string' ? row.summary : null,
  };
}

/** Kun `published=true` og `nb`/`nn` — aldri `en` eller upubliserte rader. */
export function pickPublishedIssueTranslations(rows: readonly IssueTranslationDbRow[]): {
  publishedNb: PublishedIssueTranslation | null;
  publishedNn: PublishedIssueTranslation | null;
} {
  let publishedNb: PublishedIssueTranslation | null = null;
  let publishedNn: PublishedIssueTranslation | null = null;

  for (const row of rows) {
    if (row.published !== true) continue;
    const lang = parseLang(row.lang);
    if (!lang) continue;
    const parsed = toPublishedRow(lang, row);
    if (lang === 'nb') publishedNb = parsed;
    if (lang === 'nn') publishedNn = parsed;
  }

  return { publishedNb, publishedNn };
}