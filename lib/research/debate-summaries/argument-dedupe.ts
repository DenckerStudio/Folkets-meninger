import { argumentQuoteDedupeKey } from '@/lib/admin/research/sakssok/argument-quote';

export const DEBATE_ARGUMENTS_MAX_PER_GROUP = 5;

function normalizeComparable(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

function tokenMultiset(text: string): string[] {
  return normalizeComparable(text)
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

/** Jaccard similarity on word tokens (for near-duplicate argument lines). */
export function debateArgumentTextSimilarity(a: string, b: string): number {
  const tokensA = tokenMultiset(a);
  const tokensB = tokenMultiset(b);
  if (tokensA.length === 0 && tokensB.length === 0) {
    return 1;
  }
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

const NEAR_DUPLICATE_SIMILARITY = 0.82;

function isNearDuplicateArgument(existing: string, candidate: string): boolean {
  if (argumentQuoteDedupeKey(existing) === argumentQuoteDedupeKey(candidate)) {
    return true;
  }
  return debateArgumentTextSimilarity(existing, candidate) >= NEAR_DUPLICATE_SIMILARITY;
}

export function dedupeDebateArgumentTexts(
  texts: ReadonlyArray<string>,
  max = DEBATE_ARGUMENTS_MAX_PER_GROUP,
): string[] {
  const out: string[] = [];
  for (const raw of texts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (out.some((existing) => isNearDuplicateArgument(existing, trimmed))) {
      continue;
    }
    out.push(trimmed);
    if (out.length >= max) break;
  }
  return out;
}