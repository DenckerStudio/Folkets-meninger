import { splitSentences } from '@/lib/admin/publishing-studio/some-motor/text-complete';

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\dæøå]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function jaccardSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function threadPartHasRepeatedSentences(partText: string): boolean {
  const t = partText.replace(/\s+/g, ' ').trim();
  if (!t) return false;
  const halves = t.slice(0, Math.floor(t.length / 2)).trimEnd();
  const secondHalf = t.slice(Math.floor(t.length / 2)).trimStart();
  if (halves.length > 25 && halves === secondHalf) return true;

  const lower = t.toLowerCase();
  const minChunk = 28;
  if (lower.length >= minChunk * 2) {
    for (let start = 0; start <= lower.length - minChunk * 2; start += 1) {
      const chunk = lower.slice(start, start + minChunk);
      if (lower.indexOf(chunk, start + minChunk) !== -1) return true;
    }
  }

  const sentences = splitSentences(partText)
    .map((s) => s.replace(/\s+/g, ' ').trim().toLowerCase())
    .filter((s) => s.length > 15);
  return new Set(sentences).size < sentences.length;
}

export function threadPartLooksLikeTitleOnly(partText: string, relatedTitle?: string | null): boolean {
  const t = partText.replace(/\s+/g, ' ').trim();
  if (!t) return true;
  if (relatedTitle) {
    const title = relatedTitle.replace(/\s+/g, ' ').trim();
    const normTitle = title.toLowerCase();
    const normPart = t.toLowerCase();
    if (normPart === normTitle) return true;
    if (normPart.startsWith(normTitle) && t.length < title.length + 80) return true;
  }
  const sentences = splitSentences(t);
  if (
    sentences.length <= 1 &&
    t.length < 42 &&
    !/\b(foreslår|tilrår|frist|behandling|behandles|behandle|vedtak|åpnet|høring|skal)\b/i.test(t)
  ) {
    return true;
  }
  if (/^#{1,6}\s/.test(t) || /^[A-ZÆØÅ][^.!?]{0,55}:$/.test(t.trim())) {
    return true;
  }
  return false;
}

/** Del gjentar vesentlig innhold fra tidligere deler (setning eller token-overlapp). */
export function threadPartSubstantiallyRepeatsEarlier(
  partText: string,
  earlierParts: string[],
  relatedTitle?: string | null,
): boolean {
  const current = partText.replace(/\s+/g, ' ').trim();
  if (!current) return true;

  const currentKey = current.toLowerCase();
  const currentTokens = normalizeTokens(current);

  for (const earlier of earlierParts) {
    const prev = earlier.replace(/\s+/g, ' ').trim();
    if (!prev) continue;
    if (currentKey === prev.toLowerCase()) return true;
    if (currentKey.includes(prev.toLowerCase()) && prev.length > 40) return true;
    if (prev.toLowerCase().includes(currentKey) && current.length > 40) return true;

    const prevSentences = splitSentences(prev).map((s) => s.trim().toLowerCase());
    for (const sentence of splitSentences(current)) {
      const sKey = sentence.trim().toLowerCase();
      if (sKey.length < 25) continue;
      if (prevSentences.some((p) => p === sKey || (p.length > 30 && sKey.includes(p)))) {
        return true;
      }
    }

    const sim = jaccardSimilarity(currentTokens, normalizeTokens(prev));
    if (sim >= 0.72) return true;
  }

  if (relatedTitle && threadPartLooksLikeTitleOnly(current, relatedTitle)) {
    const titleTokens = normalizeTokens(relatedTitle);
    if (jaccardSimilarity(currentTokens, titleTokens) >= 0.55) return true;
  }

  return false;
}