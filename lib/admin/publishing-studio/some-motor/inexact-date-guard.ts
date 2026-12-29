const NB_MONTHS =
  'januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember';

/** Frist uten konkret dag, f.eks. «frist i januar 2027». */
const INEXACT_FRIST_RE = new RegExp(
  `\\bfrist(?:en)?\\s+(?:i\\s+)?(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'i',
);

const EXACT_NB_DATE_RE = new RegExp(
  `\\b\\d{1,2}\\.\\s*(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'i',
);

/** Planlagt hendelse / frist — ikke bakgrunn («la fram i mars 2026»). */
const INEXACT_SCHEDULED_EVENT_RE = new RegExp(
  `\\b(?:` +
    `frist(?:en)?(?:\\s+for)?` +
    `|høringsfrist(?:en)?` +
    `|innen\\s+(?:ut\\s+)?(?:${NB_MONTHS})` +
    `|behandling(?:en)?\\s+er\\s+satt\\s+til` +
    `|satt\\s+til` +
    `|planlagt\\s+(?:behandling|votering|til)?` +
    `|skal\\s+behandles?` +
    `|votering\\s+(?:i|planlagt)` +
    `)\\s+(?:i\\s+)?(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'gi',
);

function hasExactDateNear(text: string, index: number, length: number): boolean {
  const start = Math.max(0, index - 32);
  const end = Math.min(text.length, index + length + 32);
  return EXACT_NB_DATE_RE.test(text.slice(start, end));
}

export function textUsesInexactDeadlineDates(text: string): string | null {
  const t = text.replace(/\s+/g, ' ').trim();
  if (INEXACT_FRIST_RE.test(t)) {
    return 'Frist må oppgis med konkret dag (f.eks. 7. januar 2027), ikke bare måned.';
  }

  for (const match of t.matchAll(INEXACT_SCHEDULED_EVENT_RE)) {
    const idx = match.index ?? 0;
    if (hasExactDateNear(t, idx, match[0].length)) continue;
    return 'Dato for frist eller planlagt behandling må være eksakt (dag, måned og år).';
  }

  return null;
}