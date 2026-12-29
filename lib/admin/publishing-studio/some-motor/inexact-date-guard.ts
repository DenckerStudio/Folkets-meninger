const NB_MONTHS =
  'januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember';

/** Frist uten konkret dag, f.eks. «frist i januar 2027». */
const INEXACT_FRIST_RE = new RegExp(
  `\\bfrist\\s+(?:i\\s+)?(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'i',
);

/** Måned+år uten dag i kontekst frist/behandling (ikke når full dato finnes i samme setning). */
const MONTH_YEAR_ONLY_RE = new RegExp(`\\b(?:${NB_MONTHS})\\s+\\d{4}\\b`, 'gi');
const EXACT_NB_DATE_RE = new RegExp(
  `\\b\\d{1,2}\\.\\s*(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'i',
);

export function textUsesInexactDeadlineDates(text: string): string | null {
  const t = text.replace(/\s+/g, ' ').trim();
  if (INEXACT_FRIST_RE.test(t)) {
    return 'Frist må oppgis med konkret dag (f.eks. 7. januar 2027), ikke bare måned.';
  }

  for (const match of t.matchAll(MONTH_YEAR_ONLY_RE)) {
    const idx = match.index ?? 0;
    const window = t.slice(Math.max(0, idx - 20), idx + match[0].length + 10);
    if (EXACT_NB_DATE_RE.test(window)) continue;
    if (/\bfrist\b/i.test(window) || /\bbehandling\b/i.test(window) || /\bhøring\b/i.test(window)) {
      return 'Dato for frist eller behandling må være eksakt (dag, måned og år).';
    }
  }

  return null;
}