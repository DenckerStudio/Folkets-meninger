import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import {
  ensureNewsletterBodyHtmlFromStudioFields,
  insertNewsletterHtmlBlock,
  renderNewsletterBlogItemBlock,
} from '@/lib/admin/publishing-studio/newsletter-draft-html';
import {
  blogSlugFromNewsletterItem,
  mergeRawNewsletterItems,
  newsletterBodyHtmlContainsBlogSlug,
  newsletterItemsForHtmlFromRaw,
  newsletterItemsShareBlogIdentity,
} from '@/lib/admin/publishing-studio/newsletter-items-raw';

export function buildNewsletterBodyWhenAddingBlogItem(input: {
  bodyHtml: string;
  introText: string;
  itemsRaw: unknown;
  newItem: NewsletterDraftItem;
}): { items: unknown; bodyHtml: string; added: boolean; alreadyInHtml: boolean } {
  const merged = mergeRawNewsletterItems(input.itemsRaw, input.newItem);
  const slug = blogSlugFromNewsletterItem(input.newItem);
  const alreadyInHtml = slug ? newsletterBodyHtmlContainsBlogSlug(input.bodyHtml, slug) : false;

  const itemsForHtml = newsletterItemsForHtmlFromRaw(merged.items).filter(
    (row) => !newsletterItemsShareBlogIdentity(row, input.newItem),
  );

  let bodyHtml = ensureNewsletterBodyHtmlFromStudioFields({
    bodyHtml: input.bodyHtml,
    introText: input.introText,
    items: itemsForHtml,
  });

  if (merged.added || !alreadyInHtml) {
    bodyHtml = insertNewsletterHtmlBlock(bodyHtml, renderNewsletterBlogItemBlock(input.newItem));
  }

  return { items: merged.items, bodyHtml, added: merged.added, alreadyInHtml };
}

export function buildInitialHoldingNewsletterBody(input: {
  introText: string;
  newItem: NewsletterDraftItem;
}): { items: unknown; bodyHtml: string } {
  const merged = mergeRawNewsletterItems([], input.newItem);
  const bodyHtml = insertNewsletterHtmlBlock(
    ensureNewsletterBodyHtmlFromStudioFields({
      bodyHtml: '',
      introText: input.introText,
      items: [],
    }),
    renderNewsletterBlogItemBlock(input.newItem),
  );
  return { items: merged.items, bodyHtml };
}