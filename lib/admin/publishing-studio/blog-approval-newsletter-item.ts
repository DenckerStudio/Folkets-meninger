import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import { newsletterItemSchema } from '@/lib/admin/publishing-studio/schemas';

export function blogApprovalNewsletterItemId(postId: string): string {
  return `blog:${postId.trim()}`;
}

function truncateForSchema(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max);
}

export function buildBlogApprovalNewsletterItem(input: {
  postId: string;
  title: string;
  url: string;
  excerpt: string | null;
}): { ok: true; item: NewsletterDraftItem } | { ok: false; error: string } {
  const id = blogApprovalNewsletterItemId(input.postId);
  const title = truncateForSchema(input.title, 300);
  const url = truncateForSchema(input.url, 2000);
  const teaserRaw = input.excerpt?.trim() ?? '';
  const teaser = teaserRaw ? truncateForSchema(teaserRaw, 500) : null;

  const candidate = {
    id,
    kind: 'blog' as const,
    title,
    url,
    teaser,
    eventDate: null,
  };

  const parsed = newsletterItemSchema.safeParse(candidate);
  if (!parsed.success) {
    return { ok: false, error: 'Kunne ikke bygge nyhetsbrev-lenke til blogginnlegget.' };
  }

  return { ok: true, item: parsed.data };
}

export function isBlogPostActuallyPublished(cmsStatus: 'published' | 'draft'): boolean {
  return cmsStatus === 'published';
}