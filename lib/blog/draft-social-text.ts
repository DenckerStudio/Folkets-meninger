import { isMilestoneBlogSourceEvent } from './milestone-source-event';
import { normalizeBlueskyText, normalizeBlogExcerpt } from './text-limits';

const MAX_EXCERPT = 300;

/** CMS `normalizeDraftSocialText` — shared semantics for Payload and fm-web tests. */
export function normalizeDraftSocialText(
  excerpt: string,
  blueskyText?: string | null,
  sourceEvent?: string | null,
): {
  excerpt: string;
  blueskyText: string;
} {
  const trimmedExcerpt = normalizeBlogExcerpt(excerpt);

  if (blueskyText !== undefined) {
    return {
      excerpt: trimmedExcerpt,
      blueskyText: normalizeBlueskyText(trimmedExcerpt, blueskyText),
    };
  }

  if (isMilestoneBlogSourceEvent(sourceEvent)) {
    return { excerpt: trimmedExcerpt, blueskyText: '' };
  }

  return {
    excerpt: trimmedExcerpt,
    blueskyText: normalizeBlueskyText(trimmedExcerpt),
  };
}

export const DRAFT_SOCIAL_TEXT_EXCERPT_MAX = MAX_EXCERPT;