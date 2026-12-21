import type { BlogDraftCmsSource } from '@/lib/blog/blog-draft-sources';
import { hostnameFromUrl } from '@/lib/sources/blocklist';
import { canonicalSourceUrl } from '@/lib/sources/normalize';

export type EditorialBlogDraftValidationErrorCode =
  | 'editorial_too_short'
  | 'placeholder_title'
  | 'invalid_editorial_sources';

export type EditorialBlogDraftInput = {
  editorialMarkdown: string;
  title?: string;
  excerpt?: string;
  sources?: unknown;
};

const PLACEHOLDER_TITLES = new Set(
  [
    'for forslaget',
    'mot forslaget',
    'uten tittel',
    'tittel',
    'placeholder',
    'utkast',
    'untitled',
    'test',
    'todo',
    'tbd',
  ].map((s) => s.toLowerCase()),
);

const MIN_EDITORIAL_WORD_COUNT = 150;
const MIN_TITLE_LENGTH = 5;

/** Strip enkel markdown for ordtelling (bevarer ord i løpende tekst). */
export function stripMarkdownForWordCount(markdown: string): string {
  let text = markdown;
  text = text.replace(/```[\s\S]*?```/g, ' ');
  text = text.replace(/`[^`]*`/g, ' ');
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/[*_~]+/g, '');
  text = text.replace(/^>\s?/gm, '');
  text = text.replace(/^[-*+]\s+/gm, '');
  text = text.replace(/^\d+\.\s+/gm, '');
  text = text.replace(/\|/g, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

export function countWordsInBlogMarkdown(markdown: string): number {
  const plain = stripMarkdownForWordCount(markdown);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function isPlaceholderBlogDraftTitle(title: string): boolean {
  const trimmed = title.trim();
  if (trimmed.length < MIN_TITLE_LENGTH) return true;
  return PLACEHOLDER_TITLES.has(trimmed.toLowerCase());
}

export function isValidEditorialSourceUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sourceLabelFromRow(row: Record<string, unknown>): string | null {
  const label =
    typeof row.label === 'string'
      ? row.label.trim()
      : typeof row.title === 'string'
        ? row.title.trim()
        : '';
  return label || null;
}

function resolveBlogDraftSourceLabel(row: Record<string, unknown>, url: string): string | null {
  const explicit = sourceLabelFromRow(row);
  if (explicit) return explicit;
  const host = hostnameFromUrl(url);
  return host || null;
}

/** Parser og validerer `sources` fra n8n (CMS-format: label + url). */
export function parseValidatedEditorialBlogDraftSources(
  raw: unknown,
):
  | { ok: true; sources: BlogDraftCmsSource[] }
  | { ok: false; error_code: 'invalid_editorial_sources' } {
  if (raw === undefined || raw === null) {
    return { ok: true, sources: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error_code: 'invalid_editorial_sources' };
  }

  const sources: BlogDraftCmsSource[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error_code: 'invalid_editorial_sources' };
    }
    const row = entry as Record<string, unknown>;
    const url = typeof row.url === 'string' ? row.url.trim() : '';
    const label = resolveBlogDraftSourceLabel(row, url);
    if (!url || !label || !isValidEditorialSourceUrl(url)) {
      return { ok: false, error_code: 'invalid_editorial_sources' };
    }
    sources.push({ label, url });
  }

  return { ok: true, sources };
}

export function validateEditorialBlogDraftInput(
  input: EditorialBlogDraftInput,
):
  | { ok: true; body_md: string; parsedSources: BlogDraftCmsSource[] }
  | { ok: false; error_code: EditorialBlogDraftValidationErrorCode } {
  const body_md = input.editorialMarkdown.trim();
  if (countWordsInBlogMarkdown(body_md) < MIN_EDITORIAL_WORD_COUNT) {
    return { ok: false, error_code: 'editorial_too_short' };
  }

  if (input.title !== undefined) {
    const title = input.title.trim();
    if (isPlaceholderBlogDraftTitle(title)) {
      return { ok: false, error_code: 'placeholder_title' };
    }
  }

  const parsedSources = parseValidatedEditorialBlogDraftSources(input.sources);
  if (!parsedSources.ok) {
    return parsedSources;
  }

  return { ok: true, body_md, parsedSources: parsedSources.sources };
}

export function mergeEditorialBlogDraftCmsSources(
  submitted: readonly BlogDraftCmsSource[],
  collected: readonly BlogDraftCmsSource[],
): BlogDraftCmsSource[] {
  const byUrl = new Map<string, BlogDraftCmsSource>();
  for (const source of collected) {
    const key = canonicalSourceUrl(source.url).toLowerCase();
    byUrl.set(key, source);
  }
  for (const source of submitted) {
    const key = canonicalSourceUrl(source.url).toLowerCase();
    byUrl.set(key, source);
  }
  return [...byUrl.values()];
}

export function extractEditorialMarkdownFromBody(body: Record<string, unknown>): string | null {
  const fromEditorial =
    typeof body.editorialMarkdown === 'string' ? body.editorialMarkdown : undefined;
  const fromAlias = typeof body.bodyMarkdown === 'string' ? body.bodyMarkdown : undefined;
  const raw = fromEditorial ?? fromAlias;
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}