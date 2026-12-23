import { metaRow, wrapPdfDocument } from '@/lib/pdf/templates/document';
import { escapeHtml } from '@/lib/pdf/escape';
import { htmlToPlainText, sanitizeStortingetHtml } from '@/lib/html-document';

export type SakBriefPdfModel = {
  title: string;
  statusLabel: string;
  reference: string | null;
  lastUpdatedLabel: string | null;
  summaryHtml: string;
  forArguments: string[];
  againstArguments: string[];
  sourceUrl: string;
  generatedDateLabel: string;
};

export function sakBriefFingerprint(model: SakBriefPdfModel): string {
  return JSON.stringify({
    title: model.title,
    statusLabel: model.statusLabel,
    reference: model.reference,
    lastUpdatedLabel: model.lastUpdatedLabel,
    summaryPlain: htmlToPlainText(model.summaryHtml),
    forArguments: model.forArguments,
    againstArguments: model.againstArguments,
  });
}

export function renderSakBriefPdfHtml(model: SakBriefPdfModel): string {
  const meta = [
    metaRow('Status', model.statusLabel),
    model.reference ? metaRow('Henvisning', model.reference) : '',
    model.lastUpdatedLabel ? metaRow('Sist oppdatert', model.lastUpdatedLabel) : '',
  ]
    .filter(Boolean)
    .join('');

  const summary =
    model.summaryHtml.trim() ||
    '<p class="meta-link">Ingen kort oppsummering er tilgjengelig for denne saken.</p>';

  const forBlock =
    model.forArguments.length > 0
      ? `<h2>Argumenter for</h2><ul class="arg-list">${model.forArguments
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}</ul>`
      : '';

  const againstBlock =
    model.againstArguments.length > 0
      ? `<h2>Argumenter mot</h2><ul class="arg-list">${model.againstArguments
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')}</ul>`
      : '';

  const inner = `<main>
    <dl class="meta-grid">${meta}</dl>
    <h2>Oppsummering</h2>
  ${summary}
  ${forBlock}
  ${againstBlock}
  </main>`;

  return wrapPdfDocument(inner, {
    title: model.title,
    sourceLabel: model.sourceUrl,
    sourceUrl: model.sourceUrl,
    generatedDateLabel: model.generatedDateLabel,
  });
}

export function summaryHtmlFromText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const paragraphs = trimmed
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('');
  return paragraphs;
}

export function summaryHtmlFromStortinget(html: string | null | undefined): string {
  if (!html?.trim()) return '';
  const safe = sanitizeStortingetHtml(html);
  if (!safe) return '';
  return `<div class="stortinget-body">${safe}</div>`;
}