import { z } from 'zod';
import {
  collectDebateSummaryContentRejections,
  type DebateSummaryContentRejection,
} from '@/lib/research/debate-summaries/content-guards';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const debateArgumentSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  approx_comment_count: z.string().trim().min(1).max(40).optional(),
});

const lovhenvisningSchema = z.object({
  tekst: z.string().trim().min(1).max(2000),
  usikker: z.boolean(),
});

const debateStandpointStanceSchema = z.enum(['for', 'against', 'nuanced']);

const debateStandpointSchema = z.object({
  label: z.string().trim().min(1).max(500),
  approx_comment_count: z.string().trim().min(1).max(40),
  /**
   * Klassifisering av standpunkt (nytt i API). Uten felt mappes kjente etiketter
   * «For forslaget» / «Mot forslaget» / «Nyansert syn» ved rendering.
   */
  stance: debateStandpointStanceSchema.optional(),
  /** Valgfri andel (0–100) for uenighetskriteriet ved avstemningsterskel. */
  share_pct: z.number().min(0).max(100).optional(),
  arguments_for: z.array(debateArgumentSchema).max(24).optional().default([]),
  arguments_against: z.array(debateArgumentSchema).max(24).optional().default([]),
});

const uuidOptional = z
  .string()
  .trim()
  .uuid()
  .optional()
  .nullable()
  .transform((value) => value ?? null);

function normalizeDebateSummaryOpsBody(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const record = { ...(body as Record<string, unknown>) };
  const topicAlias =
    typeof record.topic_id === 'string' && record.topic_id.trim() ? record.topic_id.trim() : null;
  if (record.research_topic_id == null && topicAlias) {
    record.research_topic_id = topicAlias;
  }
  delete record.topic_id;
  return record;
}

const upsertDebateSummaryBodyObjectSchema = z
  .object({
    research_topic_id: uuidOptional,
    reddit_signal_id: uuidOptional,
    period_start: z
      .string()
      .trim()
      .regex(ISO_DATE_RE, 'period_start må være YYYY-MM-DD'),
    period_end: z
      .string()
      .trim()
      .regex(ISO_DATE_RE, 'period_end må være YYYY-MM-DD'),
    standpoints: z.array(debateStandpointSchema).min(1).max(12),
    /** Valgfri tittel fra lokal AI; brukes bare når tematittel mangler. */
    title: z.string().trim().min(1).max(500).optional(),
    /** Antall kommentarer analysert for andeler (uenighetskriteriet). */
    analyzed_comment_count: z.number().int().min(0).optional(),
    /** Klassifisering: ønske om endring i lov eller regel (n8n). */
    endringsonske: z.boolean().optional(),
    /** Samlet engasjementstall for vekkerklokke/terskel. */
    engasjement: z.number().int().min(0).optional(),
    lovhenvisning: lovhenvisningSchema.optional(),
    model: z.string().trim().min(1).max(200).optional().nullable(),
    run_id: z.string().trim().min(1).max(200).optional().nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const hasTopic = Boolean(value.research_topic_id);
    const hasSignal = Boolean(value.reddit_signal_id);
    if (hasTopic === hasSignal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Oppgi enten research_topic_id eller reddit_signal_id, ikke begge',
        path: ['research_topic_id'],
      });
    }
    const start = value.period_start;
    const end = value.period_end;
    if (start > end) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'period_end må være på eller etter period_start',
        path: ['period_end'],
      });
    }
  });

export const upsertDebateSummaryBodySchema = z.preprocess(
  normalizeDebateSummaryOpsBody,
  upsertDebateSummaryBodyObjectSchema,
);

export type UpsertDebateSummaryBody = z.infer<typeof upsertDebateSummaryBodyObjectSchema>;

export type ParseUpsertDebateSummaryResult =
  | { ok: true; input: UpsertDebateSummaryBody }
  | { ok: false; status: 400; error: string }
  | { ok: false; status: 422; rejections: DebateSummaryContentRejection[] };

function flattenStandpointTexts(
  standpoints: UpsertDebateSummaryBody['standpoints'],
): Array<{ field: string; text: string }> {
  const rows: Array<{ field: string; text: string }> = [];
  standpoints.forEach((standpoint, sIndex) => {
    rows.push({
      field: `standpoints.${sIndex}.label`,
      text: standpoint.label,
    });
    rows.push({
      field: `standpoints.${sIndex}.approx_comment_count`,
      text: standpoint.approx_comment_count,
    });
    standpoint.arguments_for.forEach((arg, aIndex) => {
      rows.push({
        field: `standpoints.${sIndex}.arguments_for.${aIndex}.text`,
        text: arg.text,
      });
      if (arg.approx_comment_count) {
        rows.push({
          field: `standpoints.${sIndex}.arguments_for.${aIndex}.approx_comment_count`,
          text: arg.approx_comment_count,
        });
      }
    });
    standpoint.arguments_against.forEach((arg, aIndex) => {
      rows.push({
        field: `standpoints.${sIndex}.arguments_against.${aIndex}.text`,
        text: arg.text,
      });
      if (arg.approx_comment_count) {
        rows.push({
          field: `standpoints.${sIndex}.arguments_against.${aIndex}.approx_comment_count`,
          text: arg.approx_comment_count,
        });
      }
    });
  });
  return rows;
}

export function parseUpsertDebateSummaryBody(body: unknown): ParseUpsertDebateSummaryResult {
  const parsed = upsertDebateSummaryBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, status: 400, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }

  const titleFields =
    typeof parsed.data.title === 'string' && parsed.data.title.trim()
      ? [{ field: 'title', text: parsed.data.title }]
      : [];

  const rejections = collectDebateSummaryContentRejections([
    ...titleFields,
    ...flattenStandpointTexts(parsed.data.standpoints),
  ]);
  if (rejections.length > 0) {
    return { ok: false, status: 422, rejections };
  }

  return { ok: true, input: parsed.data };
}

export function toDebateSummaryRpcPayload(input: UpsertDebateSummaryBody): Record<string, unknown> {
  return {
    research_topic_id: input.research_topic_id,
    reddit_signal_id: input.reddit_signal_id,
    period_start: input.period_start,
    period_end: input.period_end,
    standpoints: input.standpoints,
    ...(input.title != null ? { title: input.title } : {}),
    ...(input.analyzed_comment_count != null
      ? { analyzed_comment_count: input.analyzed_comment_count }
      : {}),
    ...(input.endringsonske != null ? { endringsonske: input.endringsonske } : {}),
    ...(input.engasjement != null ? { engasjement: input.engasjement } : {}),
    ...(input.lovhenvisning != null ? { lovhenvisning: input.lovhenvisning } : {}),
    ...(input.model != null ? { model: input.model } : {}),
    ...(input.run_id != null ? { run_id: input.run_id } : {}),
  };
}