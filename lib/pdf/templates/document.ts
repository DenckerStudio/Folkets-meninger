import { escapeHtml } from '@/lib/pdf/escape';
import { safePrintHref } from '@/lib/pdf/safe-url';

export type PdfDocumentMeta = {
  title: string;
  sourceLabel: string;
  sourceUrl: string;
  generatedDateLabel: string;
};

export function wrapPdfDocument(innerMainHtml: string, meta: PdfDocumentMeta): string {
  const sourceHref = safePrintHref(meta.sourceUrl);
  const sourceBlock = sourceHref
    ? `<p class="meta-link"><a href="${escapeHtml(sourceHref)}">${escapeHtml(meta.sourceLabel)}</a></p>`
    : `<p class="meta-link">${escapeHtml(meta.sourceLabel)}</p>`;

  return `<!DOCTYPE html>
<html lang="nb">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(meta.title)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 11pt;
      line-height: 1.5;
      color: #001433;
      margin: 0;
      padding: 0;
    }
    header.doc-header {
      border-bottom: 2px solid #00205b;
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 10pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #00205b;
      margin: 0 0 4px 0;
    }
    h1.doc-title {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 20pt;
      line-height: 1.25;
      margin: 0;
      color: #001433;
    }
    .meta-grid {
      margin: 16px 0 20px 0;
      font-size: 10pt;
      color: #334155;
    }
    .meta-grid dt {
      font-weight: 600;
      margin: 0;
    }
    .meta-grid dd {
      margin: 0 0 10px 0;
    }
    .meta-link {
      font-size: 10pt;
      color: #475569;
      word-break: break-word;
    }
    main p { margin: 0 0 10px 0; }
    main h2 {
      font-size: 13pt;
      margin: 22px 0 8px 0;
      color: #00205b;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }
    main h3 { font-size: 12pt; margin: 16px 0 6px 0; }
    main ul, main ol { margin: 0 0 12px 1.2em; padding: 0; }
    main li { margin-bottom: 6px; }
    main pre {
      background: #f1f5f9;
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 9.5pt;
      overflow-wrap: anywhere;
    }
    main code { font-size: 9.5pt; }
    .arg-list { margin: 0; padding-left: 1.2em; }
    .arg-list li { margin-bottom: 8px; }
    .sources-list { margin: 0; padding-left: 1.2em; }
    .sources-list li { margin-bottom: 6px; font-size: 10pt; }
    footer.doc-footer {
      margin-top: 28px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      font-size: 9pt;
      color: #64748b;
    }
    a { color: #00205b; text-decoration: none; }
  </style>
</head>
<body>
  <header class="doc-header">
    <p class="brand">Folkets Meninger</p>
    <h1 class="doc-title">${escapeHtml(meta.title)}</h1>
  </header>
  ${innerMainHtml}
  <footer class="doc-footer">
    <p>Generert ${escapeHtml(meta.generatedDateLabel)} · Folkets Meninger (folkets-meninger.no)</p>
    ${sourceBlock}
  </footer>
</body>
</html>`;
}

export function metaRow(label: string, value: string): string {
  if (!value.trim()) return '';
  return `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`;
}