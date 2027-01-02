import type { HurtigsporGeneratedContent, HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

export const HURTIGSPOR_FACT_RECEIPT_SCHEMA = 'fm-hurtigspor-fact-receipt-v1';

export function buildHurtigsporFactReceipt(params: {
  source: HurtigsporSourceDocument;
  content: HurtigsporGeneratedContent;
  verbatimCheckOk: boolean;
}): Record<string, unknown> {
  return {
    schema: HURTIGSPOR_FACT_RECEIPT_SCHEMA,
    sourceKind: params.source.sourceKind,
    sourceUrl: params.source.sourceUrl,
    eventKind: params.source.eventKind,
    detectedAt: params.source.detectedAtIso,
    verbatimCheckOk: params.verbatimCheckOk,
    factsFromSourceOnly: params.source.facts,
    generatedAt: new Date().toISOString(),
    contentSchema: params.content.schema,
  };
}