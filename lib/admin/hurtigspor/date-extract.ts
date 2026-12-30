const MONTH =
  '(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)';

/** Norsk dato med år, med eller uten mellomrom etter punktum (f.eks. 1.januar 2027). */
export const NB_DATE_WITH_YEAR_RE = new RegExp(
  `\\b(\\d{1,2})\\.\\s*(${MONTH})\\s+(20\\d{2})\\b`,
  'gi',
);

const IKRAFT_PHRASE_RE =
  /\b(lovfestes|settes i kraft|trer i kraft|ikrafttredelse|ikraftsetter|gjelder fra)\b/gi;

export type IkraftExtraction =
  | { ok: true; dateText: string }
  | { ok: false; reason: string };

export function extractIkraftDateBoundToPhrase(text: string): IkraftExtraction {
  const lower = text.toLowerCase();
  if (/\bdelt ikraftsetting\b/i.test(text)) {
    return { ok: false, reason: 'Delt ikraftsetting — krever manuell vurdering.' };
  }

  const phraseHits: Array<{ index: number; end: number }> = [];
  for (const match of text.matchAll(IKRAFT_PHRASE_RE)) {
    if (match.index !== undefined) {
      phraseHits.push({ index: match.index, end: match.index + match[0].length });
    }
  }
  if (phraseHits.length === 0) {
    return { ok: false, reason: 'Fant ingen ikraft-frase i kilden.' };
  }

  const dates = [...text.matchAll(NB_DATE_WITH_YEAR_RE)].map((m) => ({
    raw: `${m[1]}. ${m[2]} ${m[3]}`,
    index: m.index ?? 0,
  }));

  const isoDates = [...text.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)].map((m) => ({
    raw: m[1],
    index: m.index ?? 0,
  }));

  const allDates = [...dates, ...isoDates];
  if (allDates.length === 0) {
    if (/\b1\.\s*januar\b/i.test(text) && !/\b1\.\s*januar\s+20\d{2}\b/i.test(text)) {
      return { ok: false, reason: 'Dato uten årstall i kilden.' };
    }
    if (/\bårsskiftet\b/i.test(text) || /\bnyttår\b/i.test(text)) {
      return { ok: false, reason: 'Relative ikraft-markør uten eksakt dato med år.' };
    }
    return { ok: false, reason: 'Fant ingen dato med år knyttet til ikraft.' };
  }

  const AFTER_WINDOW = 80;
  const BEFORE_WINDOW = 28;
  const bound: string[] = [];
  for (const phrase of phraseHits) {
    for (const d of allDates) {
      if (d.index < phrase.index) {
        const distBefore = phrase.index - d.index;
        if (distBefore <= BEFORE_WINDOW) bound.push(d.raw);
        continue;
      }
      const distAfter = d.index - phrase.end;
      if (distAfter >= 0 && distAfter <= AFTER_WINDOW) {
        bound.push(d.raw);
      }
    }
  }

  const unique = [...new Set(bound)];
  if (unique.length !== 1) {
    return {
      ok: false,
      reason:
        unique.length === 0
          ? 'Fant ingen dato innenfor ikraft-frase.'
          : 'Flere datoer knyttet til ikraft — utkast.',
    };
  }
  return { ok: true, dateText: unique[0] };
}

export function extractVerbatimLeadSentence(text: string, eventKind: string): string | null {
  const sentences = splitSentences(text);
  const patterns: RegExp[] = [];
  if (eventKind === 'lov_ikrafttredelse') {
    patterns.push(/\blovfestes\b/i, /\bsettes i kraft\b/i, /\btrer i kraft\b/i);
  }
  if (eventKind === 'lov_vedtatt') {
    patterns.push(/\bvedtatt\b/i, /\blovfestes\b/i);
  }
  if (eventKind === 'ferdig_votering') {
    patterns.push(/\bvedtatt\b/i, /\bforkastet\b/i, /\benstemmig\b/i);
  }
  const matching = sentences.filter((sentence) => patterns.some((p) => p.test(sentence)));
  if (matching.length > 0) {
    return matching.sort((a, b) => a.length - b.length)[0]?.trim() ?? null;
  }
  return sentences[0]?.trim() ?? null;
}

/** Deler på setningsgrenser uten å splitte på «1.» i datoer eller «mv.». */
export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;
    const windowBefore = normalized.slice(Math.max(0, i - 10), i);
    const after = normalized.slice(i + 1, i + 8);
    if (/\bmv\.?$/i.test(windowBefore)) continue;
    if (/\bbl\.a\.?$/i.test(windowBefore)) continue;
    if (/bl$/i.test(windowBefore.trimEnd()) && /^a[.\s]/i.test(after)) continue;
  const trimmedAfter = after.trimStart();
    if (/\d$/.test(windowBefore.trimEnd()) && /^(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\b/i.test(trimmedAfter)) {
      continue;
    }
    if (/^\.\s*\d/.test(`.${after}`) && /^\.\s*\d{1,2}\.\s*(?:januar|februar)/i.test(`.${after}`)) {
      continue;
    }
    if (/^\.\s*\d/.test(`.${after}`)) continue;
    const segment = normalized.slice(start, i + 1).trim();
    if (segment.length > 0) parts.push(segment);
    start = i + 1;
  }
  const tail = normalized.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

export function firstSentenceSafe(text: string): string {
  const parts = splitSentences(text);
  return parts[0]?.trim() ?? text.trim();
}