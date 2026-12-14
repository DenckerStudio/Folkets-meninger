import { isMilestoneBlogSourceEvent } from '@/lib/blog/milestone-source-event';
import { normalizeBlueskyText } from '@/lib/blog/text-limits';

export function resolveBlueskyTextForNewDraft(
  excerpt: string,
  blueskyRaw: string | null | undefined,
  sourceEvent: string | null | undefined,
): string {
  if (blueskyRaw !== undefined) {
    return normalizeBlueskyText(excerpt, blueskyRaw);
  }
  if (isMilestoneBlogSourceEvent(sourceEvent)) {
    return '';
  }
  return normalizeBlueskyText(excerpt);
}

export function resolveBlueskyTextOnAdminPublish(
  excerpt: string,
  existingBluesky: string | null | undefined,
  shareOnBluesky: boolean,
): string {
  if (!shareOnBluesky) {
    return '';
  }
  const trimmed = existingBluesky?.trim() ?? '';
  if (trimmed) {
    return normalizeBlueskyText(excerpt, trimmed);
  }
  return normalizeBlueskyText(excerpt);
}