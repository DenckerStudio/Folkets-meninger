import { normalizeBlogFactReceipt } from '@/lib/blog/fact-receipt';

export const EDITORIAL_INSIGHT_FACT_RECEIPT_SCHEMA = 'fm-admin-editorial-insight-fact-receipt-v1';

export type EditorialInsightFactReceiptInput = {
  source: string;
  sourceId: string;
  periodDays: number;
  deterministic: Record<string, string | number | boolean | null>;
  ai?: { newsValueScore?: number; rationale?: string; aiUsed?: boolean };
  generatedAt: string;
};

export function buildEditorialInsightFactReceipt(
  input: EditorialInsightFactReceiptInput,
): string {
  const payload = {
    schema: EDITORIAL_INSIGHT_FACT_RECEIPT_SCHEMA,
    source: input.source,
    source_id: input.sourceId,
    period_days: input.periodDays,
    deterministic: input.deterministic,
    ai: input.ai ?? null,
    generated_at: input.generatedAt,
    admin_only: true,
  };
  return normalizeBlogFactReceipt(JSON.stringify(payload, null, 2));
}