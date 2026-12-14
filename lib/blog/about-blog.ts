import {
  cmsBlogOpsListBySourceEventPrefix,
  type BlogOpsListedDraft,
} from '@/lib/cms/blog-ops-client';

/** Payload category seeded in `cms/src/seed/seedBaseData.ts`. */
export const ABOUT_BLOG_CATEGORY_SLUG = 'om-folkets-meninger';
export const ABOUT_BLOG_SOURCE_PREFIX = 'about:';
export const ABOUT_BLOG_TITLE_MIN = 3;
export const ABOUT_BLOG_ANGLE_MAX = 600;

const NOT_WORD_BEFORE = '(?<![\\p{L}\\p{N}])';
const NOT_WORD_AFTER = '(?![\\p{L}\\p{N}])';

/** Names that must stay out of about-posts (see AGENTS.md «Never do this»). */
const FORBIDDEN_ABOUT_TERMS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'BankID', pattern: new RegExp(`${NOT_WORD_BEFORE}bank[\\s-]?id${NOT_WORD_AFTER}`, 'iu') },
  { label: 'MinID', pattern: new RegExp(`${NOT_WORD_BEFORE}min-?id${NOT_WORD_AFTER}`, 'iu') },
  // Case-sensitive: «folkets stemmer» (the votes) is ordinary prose, the old brand name is not.
  { label: 'Folkets Stemme', pattern: new RegExp(`Folkets[\\s-]+Stemme${NOT_WORD_AFTER}`, 'u') },
  { label: 'folkets-stemme.no', pattern: /folkets-?stemme\.no/iu },
  { label: 'Reddit', pattern: new RegExp(`${NOT_WORD_BEFORE}reddit${NOT_WORD_AFTER}`, 'iu') },
];

export function findForbiddenAboutTerms(text: string): string[] {
  return FORBIDDEN_ABOUT_TERMS.filter((term) => term.pattern.test(text)).map((term) => term.label);
}

export function aboutBlogSourceEvent(requestId: string): string {
  return `${ABOUT_BLOG_SOURCE_PREFIX}${requestId.trim()}`;
}

export async function listAboutBlogDrafts(): Promise<{
  drafts: BlogOpsListedDraft[];
  lookupFailed: boolean;
}> {
  const listed = await cmsBlogOpsListBySourceEventPrefix(ABOUT_BLOG_SOURCE_PREFIX);
  if (listed === null) {
    return { drafts: [], lookupFailed: true };
  }
  return { drafts: listed, lookupFailed: false };
}