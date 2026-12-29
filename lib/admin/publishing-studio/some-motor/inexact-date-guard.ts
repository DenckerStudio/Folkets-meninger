const NB_MONTHS =
  'januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember';

/** Frist uten konkret dag, f.eks. «frist i januar 2027». */
const INEXACT_FRIST_RE = new RegExp(
  `\\bfrist\\s+(?:i\\s+)?(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'i',
);

const MONTH_YEAR_ONLY_RE = new RegExp(`\\b(?:${NB_MONTHS})\\s+\\d{4}\\b`, 'gi');
const EXACT_NB_DATE_RE = new RegExp(
  `\\b\\d{1,2}\\.\\s*(?:${NB_MONTHS})\\s+\\d{4}\\b`,
  'i',
);

const SCHEDULE_CONTEXT_RE =
  /\b(frist|behandling|høring|satt til|planlagt(?:\s+til)?|innen|skal behandles|votering)\b/i;

const IN_I_MONTH_YEAR_RE = new RegExp(`\\bi\\s+(?:${NB_MONTHS})\\s+\\d{4}\\b`, 'gi');
const SATT_TIL_MONTH_RE = new RegExp(`\\bsatt til\\s+(?:${NB_MONTHS})\\s+\\d{4}\\b`, 'gi');

function hasExactDateNear(text: string, index: number, length: number): boolean {
  const start = Math.max(0, index - 28);
  const end = Math.min(text.length, index + length + 28);
  return EXACT_NB_DATE_RE.test(text.slice(start, end));
}

export function textUsesInexactDeadlineDates(text: string): string | null {
  const t = text.replace(/\s+/g, ' ').trim();
  if (INEXACT_FRIST_RE.test(t)) {
    return 'Frist må oppgis med konkret dag (f.eks. 7. januar 2027), ikke bare måned.';
  }

  for (const match of t.matchAll(IN_I_MONTH_YEAR_RE)) {
    const idx = match.index ?? 0;
    if (hasExactDateNear(t, idx, match[0].length)) continue;
    return 'Dato må være eksakt (dag, måned og år), ikke bare måned.';
  }

  for (const match of t.matchAll(SATT_TIL_MONTH_RE)) {
    const idx = match.index ?? 0;
    if (hasExactDateNear(t, idx, match[0].length)) continue;
    return 'Dato må være eksakt (dag, måned og år), ikke bare måned.';
  }

  for (const match of t.matchAll(MONTH_YEAR_ONLY_RE)) {
    const idx = match.index ?? 0;
    if (hasExactDateNear(t, idx, match[0].length)) continue;
    const window = t.slice(Math.max(0, idx - 36), idx + match[0].length + 16);
    if (SCHEDULE_CONTEXT_RE.test(window)) {
      return 'Dato for frist eller behandling må være eksakt (dag, måned og år).';
    }
  }

  return null;
}