export const AI_RELEVANCE_BATCH_SIZE = 24;

export type AiRelevanceBatchMerge =
  | { kind: 'selected'; relevantIds: Set<string> }
  /** Modellen returnerte bare ukjente id-er — behold hele batchen. */
  | { kind: 'keep_batch' }
  /** Modellen sa ingen treff — tom mengde. */
  | { kind: 'none' };

function parseBatchIndex(raw: string, batchSize: number): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 1 || n > batchSize) return null;
  return n - 1;
}

/**
 * Slår sammen batch-svar fra modellen (tall 1..n eller faktiske id-er).
 * Ved blanding av gyldige og ugyldige id-er: behold hele batchen (deterministisk).
 */
export function mergeAiRelevanceBatchIds(input: {
  batchIds: string[];
  modelIds: string[];
}): AiRelevanceBatchMerge {
  if (input.modelIds.length === 0) {
    return { kind: 'none' };
  }

  const known = new Set(input.batchIds);
  const resolved = new Set<string>();
  let invalidCount = 0;

  for (const entry of input.modelIds) {
    if (typeof entry !== 'string' || !entry.trim()) {
      invalidCount += 1;
      continue;
    }
    const raw = entry.trim();
    const asIndex = parseBatchIndex(raw, input.batchIds.length);
    if (asIndex !== null) {
      resolved.add(input.batchIds[asIndex]!);
      continue;
    }
    if (known.has(raw)) {
      resolved.add(raw);
      continue;
    }
    invalidCount += 1;
  }

  if (resolved.size === 0) {
    return { kind: 'keep_batch' };
  }
  if (invalidCount > 0) {
    return { kind: 'keep_batch' };
  }
  return { kind: 'selected', relevantIds: resolved };
}