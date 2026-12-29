import { normalizeBlogFactReceipt } from '@/lib/blog/fact-receipt';

export const POLL_THRESHOLD_FACT_RECEIPT_SCHEMA = 'fm-admin-poll-threshold-fact-receipt-v1';

export type PollThresholdFactReceiptInput = {
  candidateId: string;
  researchTopicId: string;
  issueId: string | null;
  deterministic: Record<string, string | number | boolean | null>;
  sources: Array<{ label: string; url?: string | null }>;
  ai?: { ingressPolished?: boolean; aiUsed?: boolean };
  generatedAt: string;
};

export function buildPollThresholdFactReceipt(input: PollThresholdFactReceiptInput): string {
  const payload = {
    schema: POLL_THRESHOLD_FACT_RECEIPT_SCHEMA,
    candidate_id: input.candidateId,
    research_topic_id: input.researchTopicId,
    issue_id: input.issueId,
    deterministic: input.deterministic,
    sources: input.sources,
    ai: input.ai ?? null,
    generated_at: input.generatedAt,
    admin_only: true,
  };
  return normalizeBlogFactReceipt(JSON.stringify(payload, null, 2));
}