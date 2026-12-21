import { z } from 'zod';

const isoDateTimeSchema = z
  .string()
  .trim()
  .datetime({ offset: true, message: 'Må være ISO-8601 med tidssone' })
  .nullable()
  .optional();

export const stortingetSporsmalFollowupSchema = z
  .object({
    speaker: z.string().trim().max(500).nullable().optional(),
    speaker_name: z.string().trim().max(500).nullable().optional(),
    text: z.string().trim().min(1).max(200_000),
    kind: z.string().trim().max(200).nullable().optional(),
  })
  .strict();

export const stortingetSporsmalSyncItemSchema = z
  .object({
    id: z.number().int().positive(),
    legacy_id: z.number().int().positive().nullable().optional(),
    sesjon_id: z.string().trim().min(1).max(32),
    sporsmal_type: z.enum(['skriftlig', 'sporretime', 'interpellasjon']),
    status: z.string().trim().max(200).nullable().optional(),
    title: z.string().trim().min(1).max(2000),
    question_text: z.string().trim().min(1).max(500_000),
    begrunnelse: z.string().trim().max(500_000).nullable().optional(),
    answer_text: z.string().trim().max(500_000).nullable().optional(),
    followups: z.array(stortingetSporsmalFollowupSchema).max(200).optional(),
    referat_id: z.string().trim().max(200).nullable().optional(),
    sporsmal_fra_id: z.string().trim().max(64).nullable().optional(),
    sporsmal_fra_navn: z.string().trim().max(500).nullable().optional(),
    sporsmal_fra_parti: z.string().trim().max(200).nullable().optional(),
    sporsmal_til_id: z.string().trim().max(64).nullable().optional(),
    sporsmal_til_navn: z.string().trim().max(500).nullable().optional(),
    besvart_av_id: z.string().trim().max(64).nullable().optional(),
    besvart_av_navn: z.string().trim().max(500).nullable().optional(),
    besvart_av_tittel: z.string().trim().max(500).nullable().optional(),
    datert_dato: isoDateTimeSchema,
    besvart_dato: isoDateTimeSchema,
    emner: z.array(z.unknown()).max(100).optional(),
    related_issue_ids: z.array(z.string().trim().min(1).max(64)).max(100).optional(),
  })
  .strict();

export const stortingetSporsmalSyncBodySchema = z
  .object({
    items: z.array(stortingetSporsmalSyncItemSchema).min(1).max(500),
  })
  .strict();

export type StortingetSporsmalSyncItem = z.infer<typeof stortingetSporsmalSyncItemSchema>;
export type StortingetSporsmalSyncBody = z.infer<typeof stortingetSporsmalSyncBodySchema>;

export function parseStortingetSporsmalSyncBody(
  body: unknown,
): { ok: true; input: StortingetSporsmalSyncBody } | { ok: false; error: string } {
  const parsed = stortingetSporsmalSyncBodySchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: 'Ugyldig body for spørsmål-sync' };
  }
  return { ok: true, input: parsed.data };
}

export function stortingetSporsmalSyncItemToRow(item: StortingetSporsmalSyncItem, now: string) {
  return {
    id: item.id,
    legacy_id: item.legacy_id ?? null,
    sesjon_id: item.sesjon_id,
    sporsmal_type: item.sporsmal_type,
    status: item.status ?? null,
    title: item.title,
    question_text: item.question_text,
    begrunnelse: item.begrunnelse ?? null,
    answer_text: item.answer_text ?? null,
    followups: item.followups ?? [],
    referat_id: item.referat_id ?? null,
    sporsmal_fra_id: item.sporsmal_fra_id ?? null,
    sporsmal_fra_navn: item.sporsmal_fra_navn ?? null,
    sporsmal_fra_parti: item.sporsmal_fra_parti ?? null,
    sporsmal_til_id: item.sporsmal_til_id ?? null,
    sporsmal_til_navn: item.sporsmal_til_navn ?? null,
    besvart_av_id: item.besvart_av_id ?? null,
    besvart_av_navn: item.besvart_av_navn ?? null,
    besvart_av_tittel: item.besvart_av_tittel ?? null,
    datert_dato: item.datert_dato ?? null,
    besvart_dato: item.besvart_dato ?? null,
    emner: item.emner ?? [],
    related_issue_ids: item.related_issue_ids ?? [],
    synced_at: now,
    updated_at: now,
  };
}