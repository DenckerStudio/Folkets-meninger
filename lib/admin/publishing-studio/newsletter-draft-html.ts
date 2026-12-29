import type { NewsletterDraftItem } from '@/lib/admin/publishing-studio/newsletter-checklist';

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

/** Studio/Listmonk-vennlig basis (600px) når body_html er tom. */
export function renderStudioNewsletterBodyHtml(input: {
  introText: string;
  items: NewsletterDraftItem[];
}): string {
  const intro = input.introText.trim()
    ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#334155;">${escapeNewsletterHtml(input.introText.trim())}</p>`
    : '';
  const blocks = input.items.map((item) => renderNewsletterBlogItemBlock(item)).join('\n');
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;">
  <tr><td align="center" style="padding:16px 8px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <tr><td style="padding:24px 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
        ${intro}
        ${blocks}
      </td></tr>
    </table>
  </td></tr>
</table>`;
}

const FOOTER_SNIPPET_RE = /<tr><td[^>]*>\s*Du mottar dette som utkast/i;

export function insertNewsletterHtmlBlock(bodyHtml: string, blockHtml: string): string {
  const html = bodyHtml;
  const footerMatch = html.search(FOOTER_SNIPPET_RE);
  if (footerMatch >= 0) {
    return `${html.slice(0, footerMatch)}${blockHtml}\n${html.slice(footerMatch)}`;
  }

  const bodyClose = html.lastIndexOf('</body>');
  if (bodyClose >= 0) {
    return `${html.slice(0, bodyClose)}${blockHtml}\n${html.slice(bodyClose)}`;
  }

  const lastDiv = html.lastIndexOf('</div>');
  if (lastDiv >= 0) {
    return `${html.slice(0, lastDiv)}${blockHtml}\n${html.slice(lastDiv)}`;
  }

  const trimmed = html.trim();
  return trimmed ? `${trimmed}\n${blockHtml}` : blockHtml;
}

export function ensureNewsletterBodyHtmlFromStudioFields(input: {
  bodyHtml: string;
  introText: string;
  items: NewsletterDraftItem[];
}): string {
  if (input.bodyHtml.trim()) return input.bodyHtml;
  if (!input.introText.trim() && input.items.length === 0) return '';
  return renderStudioNewsletterBodyHtml({
    introText: input.introText,
    items: input.items,
  });
}