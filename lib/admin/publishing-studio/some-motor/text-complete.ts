const NB_MONTHS =
  'januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember';

/** Ikke del etter «7.» i «7. januar 2027» eller «kl.» / «23.59.» — kun etter reell setningsslutt. */
const SENTENCE_SPLIT_RE = new RegExp(
  `(?<=[.!?])(?<![0-9]\\.)(?<!\\bkl\\.)(?<!\\bca\\.)\\s+`,
  'gi',
);

/** Tid og dato-abkorting som ikke skal deles som egne «setninger». */
const CLOCK_FRAGMENT_RE = /^\d{1,2}\.\d{2}\.?$/;

export function splitSentences(text: string): string[] {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return [];
  const raw = trimmed.split(SENTENCE_SPLIT_RE).filter(Boolean);
  const merged: string[] = [];
  for (const piece of raw) {
    const prev = merged[merged.length - 1];
    if (prev && CLOCK_FRAGMENT_RE.test(piece.trim()) && /\bkl\.?\s*$/i.test(prev)) {
      merged[merged.length - 1] = `${prev} ${piece}`.replace(/\s+/g, ' ').trim();
      continue;
    }
    merged.push(piece);
  }
  return merged;
}

function looksLikeTrailingFragment(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (/\b\d{1,2}\.\s*$/.test(t) && !/\d\.\d{2}\.\s*$/.test(t)) return true;
  if (/\b(?:og|eller|med|om|i|til|på|fra|for|den|det|en|et)\s*$/i.test(t)) return true;
  if (
    !/\d\.\d{2}\.\s*$/.test(t) &&
    new RegExp(`\\b\\d{1,2}\\.\\s*(?:${NB_MONTHS})\\s*$`, 'i').test(t)
  ) {
    return true;
  }
  if (/\bkl\.?\s*$/i.test(t)) return true;
  if (CLOCK_FRAGMENT_RE.test(t)) return true;
  if (/\bkl\.?\s+\d{1,2}\.\s*$/i.test(t)) return true;
  return false;
}

/** Fullstendig setning egnet for publisering — aldri avkortet dato eller brønn. */
export function isPublishingReadySomeBody(body: string): boolean {
  const t = body.replace(/\s+/g, ' ').trim();
  if (t.length < 8) return false;
  if (!/[.!?]$/.test(t)) return false;
  if (looksLikeTrailingFragment(t)) return false;
  const sentences = splitSentences(t);
  if (sentences.length === 0) return false;
  const last = sentences[sentences.length - 1] ?? t;
  if (looksLikeTrailingFragment(last)) return false;
  if (!/[.!?]$/.test(last.trim())) return false;
  return true;
}

/** Beholder hele setninger innenfor maxChars (ingen «…» eller kunstig punktum). */
export function firstCompleteSentencesUpTo(text: string, maxChars: number): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  if (trimmed.length <= maxChars && isPublishingReadySomeBody(trimmed)) return trimmed;
  if (trimmed.length <= maxChars && /[.!?]$/.test(trimmed)) return trimmed;

  const sentences = splitSentences(trimmed);
  let out = '';
  for (const sentence of sentences) {
    const piece = out ? `${out} ${sentence}` : sentence;
    if (piece.length > maxChars) break;
    if (!/[.!?]$/.test(sentence.trim())) continue;
    out = piece;
  }
  if (out && isPublishingReadySomeBody(out)) return out;

  for (const sentence of sentences) {
    if (sentence.length <= maxChars && isPublishingReadySomeBody(sentence)) {
      return sentence;
    }
  }

  return '';
}

export function truncatePostBodyToLimit(
  body: string,
  maxChars: number,
  composedLength: (candidateBody: string) => number,
): string {
  let candidate = body.replace(/\s+/g, ' ').trim();
  if (!candidate) return candidate;
  if (composedLength(candidate) <= maxChars && isPublishingReadySomeBody(candidate)) {
    return candidate;
  }

  const sentences = splitSentences(candidate);
  if (sentences.length > 0) {
    let out = '';
    for (const sentence of sentences) {
      if (!/[.!?]$/.test(sentence.trim())) continue;
      const piece = out ? `${out} ${sentence}` : sentence;
      if (composedLength(piece) > maxChars) break;
      out = piece;
    }
    if (out && composedLength(out) <= maxChars && isPublishingReadySomeBody(out)) {
      return out;
    }
    for (const sentence of sentences) {
      if (
        composedLength(sentence) <= maxChars &&
        isPublishingReadySomeBody(sentence)
      ) {
        return sentence;
      }
    }
    for (const sentence of sentences) {
      if (composedLength(sentence) <= maxChars && sentence.trim()) {
        return sentence.trim();
      }
    }
  }

  const compact = candidate.replace(/\s+/g, ' ').trim();
  if (compact) {
    let slice = compact;
    while (slice.length > 0 && composedLength(slice) > maxChars) {
      slice = slice.slice(0, Math.max(0, slice.length - 1)).trim();
    }
    if (slice) return slice;
  }

  return '';
}