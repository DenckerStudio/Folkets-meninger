export const MILESTONE_BLOG_SOURCE_PREFIX = 'milestone:';

export function isMilestoneBlogSourceEvent(
  sourceEvent: string | null | undefined,
): boolean {
  return Boolean(sourceEvent?.trim().startsWith(MILESTONE_BLOG_SOURCE_PREFIX));
}

/** Default «Del på Bluesky» in admin when the client omits an explicit choice. */
export function defaultShareOnBlueskyOnPublish(
  sourceEvent: string | null | undefined,
): boolean {
  return !isMilestoneBlogSourceEvent(sourceEvent);
}