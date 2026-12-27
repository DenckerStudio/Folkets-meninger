const SENTENCE_SPLIT_RE = /(?<=[.!?])\s+/;

export function splitSentences(text: string): string[] {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return [];
  return trimmed.split(SENTENCE_SPLIT_RE).filter(Boolean);
}

/** Beholder hele setninger innenfor maxChars (ingen «…» midt i setning). */
export function firstCompleteSentencesUpTo(text: string, maxChars: number): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  if (trimmed.length <= maxChars) return trimmed;

  const sentences = splitSentences(trimmed);
  if (sentences.length === 0) {
    return truncateAtWordBoundary(trimmed, maxChars);
  }

  let out = '';
  for (const sentence of sentences) {
    const piece = out ? `${out} ${sentence}` : sentence;
    if (piece.length > maxChars) break;
    out = piece;
  }
  if (out) return out;

  return truncateAtWordBoundary(sentences[0] ?? trimmed, maxChars);
}

function truncateAtWordBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace > 20 ? slice.slice(0, lastSpace).trim() : slice.trim();
  if (/[.!?]$/.test(base)) return base;
  return `${base}.`;
}

export function truncatePostBodyToLimit(
  body: string,
  maxChars: number,
  composedLength: (candidateBody: string) => number,
): string {
  let candidate = body.replace(/\s+/g, ' ').trim();
  if (!candidate) return candidate;
  if (composedLength(candidate) <= maxChars) return candidate;

  const sentences = splitSentences(candidate);
  if (sentences.length > 0) {
    let out = '';
    for (const sentence of sentences) {
      const piece = out ? `${out} ${sentence}` : sentence;
      if (composedLength(piece) > maxChars) break;
      out = piece;
    }
    if (out && composedLength(out) <= maxChars) return out;
    if (sentences[0] && composedLength(sentences[0]) <= maxChars) {
      return sentences[0];
    }
  }

  let shortened = candidate;
  while (shortened.length > 40 && composedLength(shortened) > maxChars) {
    shortened = truncateAtWordBoundary(shortened, shortened.length - 16);
  }
  return shortened;
}