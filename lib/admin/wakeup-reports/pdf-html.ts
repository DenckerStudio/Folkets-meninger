import type { WakeupReportDraftRow } from '@/lib/admin/wakeup-reports/service';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function listItems(items: string[]): string {
  if (items.length === 0) return '<p>—</p>';
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

export function buildWakeupReportPdfHtml(row: WakeupReportDraftRow): string {
  const title = escapeHtml(row.tema);
  const standpunkt = escapeHtml(row.standpunkt ?? '—');
  return `<!DOCTYPE html>
<html lang="nb">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, sans-serif; font-size: 12pt; line-height: 1.45; color: #111; padding: 24px; }
    h1 { font-size: 20pt; margin: 0 0 12px; }
    h2 { font-size: 14pt; margin: 20px 0 8px; }
    p, ul { margin: 0 0 10px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p><strong>Rapportutkast (vekkerklokke)</strong> — manuell vurdering, ikke sendt automatisk.</p>
  <h2>Standpunkt</h2>
  <p>${standpunkt}</p>
  <h2>Argumenter for</h2>
  ${listItems(row.argumenterFor)}
  <h2>Argumenter mot</h2>
  ${listItems(row.argumenterMot)}
  <h2>Seriøsitet</h2>
  <p>${row.seriousnessScore != null ? `${row.seriousnessScore}/100` : '—'}</p>
</body>
</html>`;
}