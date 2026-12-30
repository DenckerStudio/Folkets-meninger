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

export function isFragmentLeadSentence(sentence: string): boolean {
  const t = sentence.trim();
  if (t.length < 8) return true;
  if (/^\d{1,4}\/\d{4}\b/.test(t)) return true;
  if (/^\d+-\d+\s+fra\b/i.test(t)) return true;
  if (/^\d+[.)]\s/.test(t) && !/\b(lovfestes|vedtatt|trer i kraft|settes i kraft)\b/i.test(t)) {
    return true;
  }
  if (/^[a-zæøå]/.test(t) && !/^«/.test(t)) return true;
  return false;
}

function scoreLeadSentence(sentence: string, eventKind: string): number {
  let score = 0;
  const hasYearDate = NB_DATE_WITH_YEAR_RE.test(sentence);
  NB_DATE_WITH_YEAR_RE.lastIndex = 0;

  if (eventKind === 'lov_ikrafttredelse') {
    if (hasYearDate) score += 12;
    if (/^\d{1,2}\.?\s*(?:januar|februar)/i.test(sentence.trim())) score += 6;
    if (/\blovfestes\b/i.test(sentence)) score += 10;
    if (/\b(settes i kraft|trer i kraft)\b/i.test(sentence)) score += 8;
    if (/\bnå\b/i.test(sentence)) score -= 4;
    if (/^fakta om\b/i.test(sentence.trim())) score -= 8;
  }
  if (eventKind === 'lov_vedtatt' || eventKind === 'ferdig_votering') {
    if (/\bvedtatt\b/i.test(sentence)) score += 8;
    if (/\benstemmig\b/i.test(sentence)) score += 6;
    if (/\bloven i sin helhet\b/i.test(sentence)) score += 4;
  }
  score += Math.min(Math.floor(sentence.length / 35), 6);
  return score;
}

export function extractVerbatimLeadSentence(text: string, eventKind: string): string | null {
  const sentences = splitSentences(text);
  const patterns: RegExp[] = [];
  if (eventKind === 'lov_ikrafttredelse') {
    patterns.push(/\blovfestes\b/i, /\bsettes i kraft\b/i, /\btrer i kraft\b/i);
  }
  if (eventKind === 'lov_vedtatt') {
    patterns.push(/\bvedtatt\b/i, /\blovfestes\b/i, /\bloven i sin helhet\b/i);
  }
  if (eventKind === 'ferdig_votering') {
    patterns.push(/\bvedtatt\b/i, /\bforkastet\b/i, /\benstemmig\b/i);
  }

  const matching = sentences.filter(
    (sentence) =>
      patterns.some((p) => p.test(sentence)) && !isFragmentLeadSentence(sentence),
  );
  if (matching.length > 0) {
    const best = matching
      .map((sentence) => ({ sentence, score: scoreLeadSentence(sentence, eventKind) }))
      .sort((a, b) => b.score - a.score || a.sentence.length - b.sentence.length)[0];
    return best?.sentence.trim() ?? null;
  }

  const fallback = sentences.find((s) => !isFragmentLeadSentence(s));
  return fallback?.trim() ?? null;
}

/** Deler på setningsgrenser uten å splitte på datoer, nr., mv. osv. */
export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch !== '.' && ch !== '!' && ch !== '?') continue;
    const windowBefore = normalized.slice(Math.max(0, i - 14), i);
    const after = normalized.slice(i + 1, i + 12);
    const trimmedBeforeEnd = windowBefore.trimEnd();

    if (/\bmv\.?$/i.test(trimmedBeforeEnd)) continue;
    if (/\bbl\.a\.?$/i.test(trimmedBeforeEnd)) continue;
    if (/\bf\.eks\.?$/i.test(trimmedBeforeEnd)) continue;
    if (/\bosv\.?$/i.test(trimmedBeforeEnd)) continue;
    if (/\b(stk|pkt|evt)\.?$/i.test(trimmedBeforeEnd)) continue;
    if (/\bnr\.?\d*$/i.test(trimmedBeforeEnd)) continue;
    if (/\bnr\.?$/i.test(trimmedBeforeEnd)) continue;
    if (/bl$/i.test(trimmedBeforeEnd) && /^a[.\s]/i.test(after)) continue;

    const trimmedAfter = after.trimStart();
    if (
      /\d$/.test(trimmedBeforeEnd) &&
      /^(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\b/i.test(
        trimmedAfter,
      )
    ) {
      continue;
    }
    if (/\d{1,2}\.$/.test(trimmedBeforeEnd) && /^\s*\d{1,2}\./.test(after)) {
      continue;
    }
    if (
      /\d$/.test(trimmedBeforeEnd) &&
      /^\.\s*\d{1,2}\.\s*(?:januar|februar)/i.test(`.${after}`)
    ) {
      continue;
    }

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