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

export function isBlogPostEligibleForChannelDrafts(input: {
  status: 'draft' | 'published';
  reviewState: string | null | undefined;
}): boolean {
  if (input.status === 'published') return true;
  return input.reviewState === 'godkjent';
}

export type NewsletterDraftPickRow = {
  workflowStatus: string;
  listmonkCampaignRef: string | null;
};

export function isNewsletterDraftOpenForBlogAppend(row: NewsletterDraftPickRow): boolean {
  if (row.workflowStatus === 'godkjent' || row.workflowStatus === 'avvist') return false;
  if (row.listmonkCampaignRef?.trim()) return false;
  if (row.workflowStatus === 'scheduled') return false;
  return row.workflowStatus === 'til_godkjenning' || row.workflowStatus === 'draft';
}

export function pickOpenNewsletterDraft<T extends NewsletterDraftPickRow>(drafts: T[]): T | null {
  const candidates = drafts.filter(isNewsletterDraftOpenForBlogAppend);
  const tilGodkjenning = candidates.find((row) => row.workflowStatus === 'til_godkjenning');
  if (tilGodkjenning) return tilGodkjenning;
  const draft = candidates.find((row) => row.workflowStatus === 'draft');
  return draft ?? null;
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

export function escapeNewsletterHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderNewsletterBlogItemBlock(item: NewsletterDraftItem): string {
  const title = escapeNewsletterHtml(item.title.trim());
  const url = escapeNewsletterHtml(item.url.trim());
  const teaser = item.teaser?.trim()
    ? `<p style="margin:0 0 8px;font-size:15px;line-height:1.55;color:#334155;">${escapeNewsletterHtml(item.teaser.trim())}</p>`
    : '';
  return `<section style="margin:0 0 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  <p style="margin:0 0 8px;font-size:16px;line-height:1.35;color:#0f172a;"><strong>${title}</strong></p>
  ${teaser}
  <p style="margin:0;"><a href="${url}" style="color:#1d4ed8;">Les blogginnlegget</a></p>
</section>`;
}

export function normalizeNewsletterUrlForMatch(url: string): string {
  try {
    const parsed = new URL(url.trim());
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.origin}${path}`;
  } catch {
    return url.trim().replace(/\/+$/, '');
  }
}

export function newsletterBodyHtmlContainsUrl(bodyHtml: string, url: string): boolean {
  const needle = normalizeNewsletterUrlForMatch(url);
  if (!needle) return false;
  const hrefNeedle = `href="${needle.replace(/"/g, '&quot;')}"`;
  if (bodyHtml.includes(hrefNeedle)) return true;
  if (bodyHtml.includes(`href="${needle}/"`)) return true;
  return bodyHtml.includes(needle);
}

export function appendBlogItemToNewsletterBodyHtml(
  bodyHtml: string,
  item: NewsletterDraftItem,
): { bodyHtml: string; added: boolean } {
  if (newsletterBodyHtmlContainsUrl(bodyHtml, item.url)) {
    return { bodyHtml, added: false };
  }
  const block = renderNewsletterBlogItemBlock(item);
  const trimmed = bodyHtml.trim();
  const next = trimmed ? `${trimmed}\n${block}` : block;
  return { bodyHtml: next, added: true };
}

export function mergeWeeklyNewsletterIngestBodyHtml(
  weeklyBodyHtml: string,
  items: NewsletterDraftItem[],
): string {
  let body = weeklyBodyHtml.trim();
  for (const item of items) {
    if (item.kind !== 'blog') continue;
    const appended = appendBlogItemToNewsletterBodyHtml(body, item);
    body = appended.bodyHtml;
  }
  return body;
}

export function appendBlogApprovalFactReceipt(
  existing: Record<string, unknown>,
  blog: { postId: string; slug: string; factText: string | null },
): Record<string, unknown> {
  const base =
    existing && typeof existing === 'object' && !Array.isArray(existing)
      ? { ...existing }
      : {};
  const entriesRaw = base.blogApprovalEntries;
  const entries: Array<Record<string, unknown>> = Array.isArray(entriesRaw)
    ? entriesRaw.filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    : [];
  const already = entries.some(
    (row) => typeof row.postId === 'string' && row.postId === blog.postId,
  );
  if (!already) {
    entries.push({
      postId: blog.postId,
      slug: blog.slug,
      ...(blog.factText ? { factText: blog.factText } : {}),
    });
  }
  return {
    ...base,
    schema: typeof base.schema === 'string' ? base.schema : 'fm-newsletter-fact-receipt-v1',
    blogApprovalEntries: entries,
  };
}

export function canMergeWeeklyNewsletterIngestIntoDraft(row: NewsletterDraftPickRow): boolean {
  return isNewsletterDraftOpenForBlogAppend(row);
}