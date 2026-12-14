/** Bluesky fields for `post.published` webhook (fm-cms → n8n). */
export function blueskyFieldsForPublishedWebhook(blueskyText?: string | null): {
  blueskyText: string;
  shareOnBluesky: boolean;
} {
  const text = (blueskyText ?? '').trim();
  return { blueskyText: text, shareOnBluesky: text.length > 0 };
}