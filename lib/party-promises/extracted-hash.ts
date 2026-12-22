import { createHash } from 'node:crypto';

export type PartyPromiseHashInput = {
  party_code: string;
  period: string;
  source_url: string;
  promise_text: string;
  chapter?: string | null;
  page_number?: number | null;
};

/** Deterministisk SHA-256 for idempotent upsert på `extracted_hash`. */
export function computePartyPromiseExtractedHash(input: PartyPromiseHashInput): string {
  const payload = [
    input.party_code.trim(),
    input.period.trim(),
    input.source_url.trim(),
    (input.chapter ?? '').trim(),
    input.page_number != null && Number.isFinite(input.page_number)
      ? String(Math.trunc(input.page_number))
      : '',
    input.promise_text.trim(),
  ].join('\u001e');
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}