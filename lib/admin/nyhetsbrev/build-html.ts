import {
  escapeNewsletterHtml,
  renderNewsletterBlogItemBlock,
} from '@/lib/admin/publishing-studio/newsletter-draft-html';
import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';
import {
  nyhetsbrevFilterRenderableBlocks,
  resolveNyhetsbrevBlockItems,
} from '@/lib/admin/nyhetsbrev/section-content';
import type { NyhetsbrevBlockMeta, NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

export {
  NYHETSBREV_EMPTY_SECTIONS_WARNING,
  nyhetsbrevBlockHasRenderableContent,
  nyhetsbrevFilterRenderableBlocks,
  nyhetsbrevHasAnyRenderableContentSection,
  resolveNyhetsbrevBlockItems,
} from '@/lib/admin/nyhetsbrev/section-content';

function asBlogNewsletterItem(item: NyhetsbrevDraftItem): NewsletterDraftItem {
  return {
    id: item.id,
    kind: 'blog',
    title: item.title,
    url: item.url,
    teaser: item.teaser,
    eventDate: item.eventDate,
  };
}

function renderBlogBlock(item: NyhetsbrevDraftItem): string {
  const title = escapeNewsletterHtml(item.title.trim());
  const url = escapeNewsletterHtml(item.url.trim());
  const date = item.eventDate?.trim()
    ? `<p style="margin:0 0 6px;font-size:13px;color:#64748b;">Publisert ${escapeNewsletterHtml(item.eventDate.trim())}</p>`
    : '';
  const teaser = item.teaser?.trim()
    ? `<p style="margin:0 0 8px;font-size:15px;line-height:1.55;color:#334155;">${escapeNewsletterHtml(item.teaser.trim())}</p>`
    : '';
  return `<section style="margin:0 0 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  ${date}
  <p style="margin:0 0 8px;font-size:16px;line-height:1.35;color:#0f172a;"><strong>${title}</strong></p>
  ${teaser}
  <p style="margin:0;"><a href="${url}" style="color:#1d4ed8;">Les blogginnlegget</a></p>
</section>`;
}

function renderPollBlock(item: NyhetsbrevDraftItem): string {
  const title = escapeNewsletterHtml(item.title.trim());
  const url = escapeNewsletterHtml(item.url.trim());
  const date = item.eventDate?.trim()
    ? `<p style="margin:0 0 6px;font-size:13px;color:#64748b;">${escapeNewsletterHtml(item.eventDate.trim())}</p>`
    : '';
  const teaser = item.teaser?.trim()
    ? `<p style="margin:0 0 8px;font-size:15px;line-height:1.55;color:#334155;">${escapeNewsletterHtml(item.teaser.trim())}</p>`
    : '';
  return `<section style="margin:0 0 16px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  ${date}
  <p style="margin:0 0 6px;font-size:16px;line-height:1.35;color:#0f172a;"><strong>${title}</strong></p>
  ${teaser}
  <p style="margin:0;"><a href="${url}" style="color:#1d4ed8;">Se avstemningen</a></p>
</section>`;
}

function renderSakBlock(item: NyhetsbrevDraftItem): string {
  const title = escapeNewsletterHtml(item.title.trim());
  const url = escapeNewsletterHtml(item.url.trim());
  const teaser = item.teaser?.trim()
    ? `<p style="margin:0 0 8px;font-size:15px;line-height:1.55;color:#334155;">${escapeNewsletterHtml(item.teaser.trim())}</p>`
    : '';
  const date = item.eventDate?.trim()
    ? `<p style="margin:0 0 6px;font-size:13px;color:#64748b;">${escapeNewsletterHtml(item.eventDate.trim())}</p>`
    : '';
  return `<section style="margin:0 0 16px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  ${date}
  <p style="margin:0 0 6px;font-size:16px;line-height:1.35;color:#0f172a;"><strong>${title}</strong></p>
  ${teaser}
  <p style="margin:0;"><a href="${url}" style="color:#1d4ed8;">Les saken</a></p>
</section>`;
}

function renderStatsBlock(item: NyhetsbrevDraftItem): string {
  const teaser = item.teaser?.trim() ? escapeNewsletterHtml(item.teaser.trim()) : '';
  return `<section style="margin:0 0 12px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  <p style="margin:0 0 6px;font-size:16px;line-height:1.35;color:#0f172a;"><strong>${escapeNewsletterHtml(item.title.trim())}</strong></p>
  <p style="margin:0;font-size:15px;line-height:1.55;color:#334155;">${teaser}</p>
</section>`;
}

function renderBlockSection(block: NyhetsbrevBlockMeta, items: NyhetsbrevDraftItem[]): string {
  const blockItems = resolveNyhetsbrevBlockItems(block, items);
  if (blockItems.length === 0) return '';

  const inner = blockItems
    .map((item) => {
      switch (item.kind) {
        case 'blog':
          return renderBlogBlock(item);
        case 'custom':
          return renderNewsletterBlogItemBlock(asBlogNewsletterItem(item));
        case 'poll':
          return renderPollBlock(item);
        case 'sak':
          return renderSakBlock(item);
        case 'stats':
          return renderStatsBlock(item);
        default: {
          const _exhaustive: never = item.kind;
          return _exhaustive;
        }
      }
    })
    .join('\n');

  return `<section style="margin:0 0 24px;">
  <h2 style="margin:0 0 12px;font-size:18px;line-height:1.3;color:#0f172a;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">${escapeNewsletterHtml(block.title)}</h2>
  ${inner}
</section>`;
}

export function renderNyhetsbrevBodyHtml(input: {
  introText: string;
  blocks: NyhetsbrevBlockMeta[];
  items: NyhetsbrevDraftItem[];
}): string {
  const intro = input.introText.trim()
    ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#334155;">${escapeNewsletterHtml(input.introText.trim())}</p>`
    : '';
  const sections = nyhetsbrevFilterRenderableBlocks(input.blocks, input.items)
    .map((block) => renderBlockSection(block, input.items))
    .join('\n');
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;">
  <tr><td align="center" style="padding:16px 8px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr><td style="padding:24px 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
        ${intro}
        ${sections}
        <p style="margin:24px 0 0;font-size:12px;line-height:1.45;color:#64748b;">Du mottar dette fordi du er påmeldt nyhetsbrevet fra Folkets Meninger.</p>
      </td></tr>
    </table>
  </td></tr>
</table>`;
}

export function defaultNyhetsbrevSubject(windowLabel: string): string {
  const compact = windowLabel.length > 70 ? `${windowLabel.slice(0, 67)}…` : windowLabel;
  return `Ukens oppsummering — ${compact}`;
}