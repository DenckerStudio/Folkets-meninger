export const AI_RELEVANCE_BATCH_SIZE = 24;

/**
 * Slår sammen batch-svar fra modellen. «invalid_only» = alle id-er ukjente → bruk deterministisk filter.
 */
export function mergeAiRelevanceBatchIds(input: {
  batchIds: string[];
  modelIds: string[];
}): 'invalid_only' | Set<string> {
  const known = new Set(input.batchIds);
  const valid = input.modelIds.filter((id) => known.has(id));
  if (input.modelIds.length > 0 && valid.length === 0) {
    return 'invalid_only';
  }
  return new Set(valid);
}