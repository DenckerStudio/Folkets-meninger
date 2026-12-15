import { z } from 'zod';
import {
  collectDebateSummaryContentRejections,
  type DebateSummaryContentRejection,
} from '@/lib/research/debate-summaries/content-guards';
import { WAKEUP_REPORT_ETIKETT } from '@/lib/research/wakeup-reports/constants';

const lovhenvisningSchema = z
  .object({
    tekst: z.string().trim().min(1).max(2000),
    usikker: z.boolean(),
  })
  .strict();

const omfangSchema = z
  .object({
    antall_kommentarer: z.number().int().min(0),
    poeng: z.number().min(0),
    antall_trader: z.number().int().min(0),
  })
  .strict();

const treffSchema = z
  .object({
    type: z.string().trim().min(1).max(80),
    id: z.string().trim().min(1).max(200),
    url: z.string().trim().url().max(2000),
  })
  .strict();

const finnesSchema = z
  .object({
    finnes: z.boolean(),
    treff: z.array(treffSchema).max(40),
  })
  .strict();

export const upsertWakeupReportBodySchema = z
  .object({
    request_id: z.string().trim().min(1).max(200),
    tema: z.string().trim().min(1).max(500),
    standpunkt: z.string().trim().min(1).max(2000),
    omfang: omfangSchema,
    argumenter_for: z.array(z.string().trim().min(1).max(2000)).max(40),
    argumenter_mot: z.array(z.string().trim().min(1).max(2000)).max(40),
    lovhenvisning: lovhenvisningSchema.nullable(),
    finnes_horing_sak_avstemning: finnesSchema,
    etikett: z.literal(WAKEUP_REPORT_ETIKETT),
    tema_id: z.string().trim().uuid().optional(),
    research_topic_id: z.string().trim().uuid().optional(),
  })
  .strict();

export type UpsertWakeupReportBody = z.infer<typeof upsertWakeupReportBodySchema>;

export type ParseUpsertWakeupReportResult =
  | { ok: true; input: UpsertWakeupReportBody; researchTopicId: string | null }
  | { ok: false; status: 400; error: string }
  | { ok: false; status: 422; rejections: DebateSummaryContentRejection[] };

function flattenWakeupTexts(input: UpsertWakeupReportBody): Array<{ field: string; text: string }> {
  const rows: Array<{ field: string; text: string }> = [
    { field: 'tema', text: input.tema },
    { field: 'standpunkt', text: input.standpunkt },
  ];
  input.argumenter_for.forEach((text, index) => {
    rows.push({ field: `argumenter_for.${index}`, text });
  });
  input.argumenter_mot.forEach((text, index) => {
    rows.push({ field: `argumenter_mot.${index}`, text });
  });
  if (input.lovhenvisning) {
    rows.push({ field: 'lovhenvisning.tekst', text: input.lovhenvisning.tekst });
  }
  return rows;
}

export function parseUpsertWakeupReportBody(body: unknown): ParseUpsertWakeupReportResult {
  const parsed = upsertWakeupReportBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, status: 400, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }

  const rejections = collectDebateSummaryContentRejections(flattenWakeupTexts(parsed.data));
  if (rejections.length > 0) {
    return { ok: false, status: 422, rejections };
  }

  const researchTopicId = parsed.data.tema_id ?? parsed.data.research_topic_id ?? null;
  return { ok: true, input: parsed.data, researchTopicId };
}

export function toWakeupReportRpcPayload(
  input: UpsertWakeupReportBody,
  researchTopicId: string | null,
): Record<string, unknown> {
  return {
    request_id: input.request_id,
    tema: input.tema,
    standpunkt: input.standpunkt,
    omfang: input.omfang,
    argumenter_for: input.argumenter_for,
    argumenter_mot: input.argumenter_mot,
    lovhenvisning: input.lovhenvisning,
    finnes_horing_sak_avstemning: input.finnes_horing_sak_avstemning,
    etikett: input.etikett,
    ...(researchTopicId ? { research_topic_id: researchTopicId, tema_id: researchTopicId } : {}),
  };
}