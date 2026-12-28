import type { PublishingStudioUiSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { blogChannelGenerationFingerprint } from '@/lib/admin/publishing-studio/some-motor/generation-fingerprint';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';

export function blogApprovalSomeFingerprint(
  slug: string,
  channel: PublishingStudioUiSomeChannel,
): string {
  return blogChannelGenerationFingerprint({ fingerprint: `blog:${slug.trim()}` }, channel);
}

export function blogApprovalNewsletterItemId(slug: string): string {
  return `blog:${slug.trim()}`;
}

export function blogApprovalStandaloneNewsletterFingerprint(postId: string): string {
  return `blog_approval_newsletter:${postId.trim()}`;
}

export function mergeNewsletterBlogItem(
  existing: NewsletterDraftItem[],
  item: NewsletterDraftItem,
): { items: NewsletterDraftItem[]; added: boolean } {
  const already = existing.some((row) => row.id === item.id || row.url === item.url);
  if (already) {
    return { items: existing, added: false };
  }
  return { items: [...existing, item], added: true };
}