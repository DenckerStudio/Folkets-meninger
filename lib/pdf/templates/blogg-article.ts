import { metaRow, wrapPdfDocument } from '@/lib/pdf/templates/document';
import { escapeHtml } from '@/lib/pdf/escape';
import { markdownToSafeHtml } from '@/lib/pdf/markdown-html';
import { safePrintHref } from '@/lib/pdf/safe-url';
import type { BlogPostSourcePublic } from '@/lib/blog/types';

export type BloggArticlePdfModel = {
  title: string;
  categoryName: string | null;
  publishedLabel: string;
  updatedLabel: string | null;
  authorLabel: string;
  bodyMarkdown: string;
  sources: BlogPostSourcePublic[];
  sourceUrl: string;
  generatedDateLabel: string;
};

export function bloggArticleFingerprint(model: BloggArticlePdfModel): string {
  return JSON.stringify({
    title: model.title,
    categoryName: model.categoryName,
    publishedLabel: model.publishedLabel,
    updatedLabel: model.updatedLabel,
    authorLabel: model.authorLabel,
    bodyMarkdown: model.bodyMarkdown,
    sources: model.sources,
  });
}

function renderSources(sources: BlogPostSourcePublic[]): string {
  if (sources.length === 0) return '';
  const items = sources
    .map((source) => {
      const href = safePrintHref(source.url);
      const title = `${source.title}${source.publisher ? ` · ${source.publisher}` : ''}`;
      const date = source.publishedAt ? ` (${source.publishedAt})` : '';
      if (href) {
        return `<li><a href="${escapeHtml(href)}">${escapeHtml(title)}</a>${escapeHtml(date)}</li>`;
      }
      return `<li>${escapeHtml(title)}${escapeHtml(date)}</li>`;
    })
    .join('');
  return `<h2>Kilder</h2><ul class="sources-list">${items}</ul>`;
}

export function renderBloggArticlePdfHtml(model: BloggArticlePdfModel): string {
  const meta = [
    model.categoryName ? metaRow('Kategori', model.categoryName) : '',
    metaRow('Publisert', model.publishedLabel),
    model.updatedLabel ? metaRow('Oppdatert', model.updatedLabel) : '',
    metaRow('Redaksjon', model.authorLabel),
  ]
    .filter(Boolean)
    .join('');

  const bodyHtml = markdownToSafeHtml(model.bodyMarkdown);

  const inner = `<main>
    <dl class="meta-grid">${meta}</dl>
    ${bodyHtml}
    ${renderSources(model.sources)}
  </main>`;

  return wrapPdfDocument(inner, {
    title: model.title,
    sourceLabel: model.sourceUrl,
    sourceUrl: model.sourceUrl,
    generatedDateLabel: model.generatedDateLabel,
  });
}