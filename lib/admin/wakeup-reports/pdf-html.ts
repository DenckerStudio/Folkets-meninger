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

function formatOmfang(omfang: WakeupReportDraftRow['omfang']): string {
  const parts: string[] = [];
  if (typeof omfang.antall_kommentarer === 'number') {
    parts.push(`${omfang.antall_kommentarer} kommentarer`);
  }
  if (typeof omfang.poeng === 'number') {
    parts.push(`${omfang.poeng} poeng`);
  }
  if (typeof omfang.antall_trader === 'number') {
    parts.push(`${omfang.antall_trader} tråder`);
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

function formatLovhenvisning(lov: WakeupReportDraftRow['lovhenvisning']): string {
  if (!lov?.tekst) return '—';
  const usikker = lov.usikker ? ' (usikker henvisning)' : '';
  return `${lov.tekst}${usikker}`;
}

function formatEksisterendeSaker(
  finnes: WakeupReportDraftRow['finnesHoringSakAvstemning'],
): string {
  if (!finnes) return '—';
  if (!finnes.finnes || finnes.treff.length === 0) {
    return 'Ingen registrerte treff i FM ennå.';
  }
  return `<ul>${finnes.treff
    .map((treff) => {
      const label = escapeHtml(`${treff.type}: ${treff.id}`);
      const url = escapeHtml(treff.url);
      return `<li><a href="${url}">${label}</a></li>`;
    })
    .join('')}</ul>`;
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
    a { color: #1e40af; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p><strong>Rapportutkast (vekkerklokke)</strong> — manuell vurdering, ikke sendt automatisk.</p>
  <h2>Standpunkt</h2>
  <p>${standpunkt}</p>
  <h2>Omfang</h2>
  <p>${escapeHtml(formatOmfang(row.omfang))}</p>
  <h2>Lovhenvisning</h2>
  <p>${escapeHtml(formatLovhenvisning(row.lovhenvisning))}</p>
  <h2>Eksisterende saker, høringer og avstemninger</h2>
  ${formatEksisterendeSaker(row.finnesHoringSakAvstemning)}
  <h2>Argumenter for</h2>
  ${listItems(row.argumenterFor)}
  <h2>Argumenter mot</h2>
  ${listItems(row.argumenterMot)}
  <h2>Seriøsitet</h2>
  <p>${row.seriousnessScore != null ? `${row.seriousnessScore}/100` : '—'}</p>
</body>
</html>`;
}