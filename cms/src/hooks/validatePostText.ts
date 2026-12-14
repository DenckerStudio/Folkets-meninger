import type { CollectionBeforeValidateHook } from 'payload';
import { APIError } from 'payload';
import { graphemeCount, truncateToGraphemes } from '@/lib/graphemes';

const MAX_EXCERPT = 300;
const MAX_BLUESKY = 300;
const MILESTONE_SOURCE_PREFIX = 'milestone:';

function isMilestoneSourceEvent(sourceEvent: string | null | undefined): boolean {
  return Boolean(sourceEvent?.trim().startsWith(MILESTONE_SOURCE_PREFIX));
}

export const validatePostText: CollectionBeforeValidateHook = ({ data, operation }) => {
  if (!data || typeof data !== 'object') return data;

  if (typeof data.excerpt === 'string' && data.excerpt.length > MAX_EXCERPT) {
    throw new APIError(`excerpt kan være maks ${MAX_EXCERPT} tegn`, 400);
  }

  const social = data.social;
  if (social && typeof social === 'object' && typeof social.blueskyText === 'string') {
    const text = social.blueskyText;
    if (graphemeCount(text) > MAX_BLUESKY) {
      throw new APIError(`blueskyText kan være maks ${MAX_BLUESKY} grafemer`, 400);
    }
  }

  if (typeof data.excerpt === 'string') {
    const sourceEvent = typeof data.sourceEvent === 'string' ? data.sourceEvent : null;
    const blueskyProvided =
      Boolean(social && typeof social === 'object' && 'blueskyText' in social);
    const shouldNormalizeSocial = operation === 'create' || blueskyProvided;

    if (shouldNormalizeSocial) {
      let blueskyArg: string | null | undefined = undefined;
      if (blueskyProvided && social && typeof social === 'object') {
        const raw = (social as { blueskyText?: unknown }).blueskyText;
        if (raw === null) {
          blueskyArg = null;
        } else if (typeof raw === 'string') {
          blueskyArg = raw;
        } else if (raw !== undefined) {
          throw new APIError('blueskyText må være en streng eller null', 400);
        }
      }

      const normalized = normalizeDraftSocialText(data.excerpt, blueskyArg, sourceEvent);
      data.excerpt = normalized.excerpt;
      data.social = {
        ...(social && typeof social === 'object' ? social : {}),
        blueskyText: normalized.blueskyText,
      };
    }
  }

  return data;
};

/** Keep in sync with `lib/blog/draft-social-text.ts` (fm-web). */
export function normalizeDraftSocialText(
  excerpt: string,
  blueskyText?: string | null,
  sourceEvent?: string | null,
): {
  excerpt: string;
  blueskyText: string;
} {
  const trimmedExcerpt = excerpt.trim().slice(0, MAX_EXCERPT);

  if (blueskyText !== undefined) {
    if (blueskyText === null || blueskyText.trim() === '') {
      return { excerpt: trimmedExcerpt, blueskyText: '' };
    }
    return {
      excerpt: trimmedExcerpt,
      blueskyText: truncateToGraphemes(blueskyText.trim(), MAX_BLUESKY),
    };
  }

  if (isMilestoneSourceEvent(sourceEvent)) {
    return { excerpt: trimmedExcerpt, blueskyText: '' };
  }

  return {
    excerpt: trimmedExcerpt,
    blueskyText: truncateToGraphemes(trimmedExcerpt, MAX_BLUESKY),
  };
}