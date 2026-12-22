import { z } from 'zod';
import { PARTY_PROMISE_DEFAULT_PERIOD, PARTY_PROMISE_INGEST_MAX_BATCH } from '@/lib/party-promises/constants';
import { computePartyPromiseExtractedHash } from '@/lib/party-promises/extracted-hash';

const topicTagsSchema = z
  .array(z.string().trim().min(1).max(120))
  .max(40)
  .default([]);

export const partyPromiseIngestItemSchema = z
  .object({
    party_code: z.string().trim().min(1).max(16),
    party_name: z.string().trim().min(1).max(200),
    period: z.string().trim().min(1).max(32).default(PARTY_PROMISE_DEFAULT_PERIOD),
    program_title: z.string().trim().min(1).max(2000),
    source_url: z.string().trim().url().max(4000),
    chapter: z.string().trim().min(1).max(2000).optional().nullable(),
    topic_tags: topicTagsSchema,
    promise_text: z.string().trim().min(1).max(24000),
    summary: z.string().trim().min(1).max(8000).optional().nullable(),
    page_number: z.number().int().min(1).max(50000).optional().nullable(),
    extracted_hash: z.string().trim().min(32).max(128).optional(),
  })
  .strict();

export const partyPromisesIngestBodySchema = z
  .object({
    promises: z.array(partyPromiseIngestItemSchema).min(1).max(PARTY_PROMISE_INGEST_MAX_BATCH),
  })
  .strict();

export type PartyPromiseIngestItem = z.infer<typeof partyPromiseIngestItemSchema>;
export type PartyPromisesIngestBody = z.infer<typeof partyPromisesIngestBodySchema>;

export type PartyPromiseIngestRow = PartyPromiseIngestItem & { extracted_hash: string };

export function withPartyPromiseExtractedHash(item: PartyPromiseIngestItem): PartyPromiseIngestRow {
  const extracted_hash =
    item.extracted_hash?.trim() ||
    computePartyPromiseExtractedHash({
      party_code: item.party_code,
      period: item.period ?? PARTY_PROMISE_DEFAULT_PERIOD,
      source_url: item.source_url,
      promise_text: item.promise_text,
      chapter: item.chapter ?? null,
      page_number: item.page_number ?? null,
    });
  return { ...item, extracted_hash };
}

export function parsePartyPromisesIngestBody(
  body: unknown,
): { ok: true; input: PartyPromisesIngestBody } | { ok: false; error: string } {
  const parsed = partyPromisesIngestBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}