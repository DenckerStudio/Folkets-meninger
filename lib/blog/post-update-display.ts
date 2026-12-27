import { BLOG_POST_UPDATE_HEADING } from '@/lib/blog/post-update-constants';
import { formatBlogDate } from '@/lib/blog/format';

export type BlogPostUpdatePublic = {
  updateDate: string;
  bodyMarkdown: string;
  publishedAt: string;
};

export function formatBlogPostUpdateHeading(updateDate: string): string {
  const label = /^\d{4}-\d{2}-\d{2}$/.test(updateDate.trim())
    ? formatBlogDate(updateDate)
    : formatBlogDate(updateDate);
  return `${BLOG_POST_UPDATE_HEADING} (${label})`;
}

/** Nyeste oppdatering øverst; hver blokk får egen h2. */
export function composeBlogPostUpdatesMarkdown(updates: BlogPostUpdatePublic[]): string {
  const sorted = updates
    .slice()
  .sort((a, b) => Date.parse(b.updateDate) - Date.parse(a.updateDate));

  const blocks: string[] = [];
  for (const update of sorted) {
    const heading = formatBlogPostUpdateHeading(update.updateDate);
    blocks.push(`## ${heading}\n\n${update.bodyMarkdown.trim()}`);
  }
  return blocks.join('\n\n');
}

export function latestBlogPostUpdateTimestamp(
  updates: BlogPostUpdatePublic[],
  fallback: string | null,
): string | null {
  if (updates.length === 0) return fallback;
  const sorted = updates
    .slice()
    .sort((a, b) => Date.parse(b.publishedAt || b.updateDate) - Date.parse(a.publishedAt || a.updateDate));
  return sorted[0]?.publishedAt ?? sorted[0]?.updateDate ?? fallback;
}