import { z } from 'zod';
import {
  ARGUMENT_SOURCE_TYPES,
  normalizeArgumentInnleggFields,
} from '@/lib/research/argument-maps/innlegg-count';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_WEEK_RE = /^\d{4}-W\d{2}$/;

const SOURCE_URL_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const argumentSourceUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine((value) => {
    if (value.startsWith('/')) return !value.startsWith('//');
    if (SOURCE_URL_UUID_RE.test(value) || /^\d+$/.test(value)) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'url må være http(s), relativ sti, sak/innlegg-id eller uuid');

const argumentSourceSchema = z.object({
  title: z.string().trim().min(1).max(500),
  url: argumentSourceUrlSchema,
  source_type: z.enum(ARGUMENT_SOURCE_TYPES),
});

const argumentRowSchema = z
  .object({
    argument: z.string().trim().min(1).max(2000),
    count: z.number().int().min(0),
    innlegg_count: z.number().int().min(0).optional(),
    delta: z.number().int(),
    source_types: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
    sources: z.array(argumentSourceSchema).min(1).max(40).optional(),
  })
  .transform((row) => normalizeArgumentInnleggFields(row));

const suggestedIssueSchema = z.object({
  issue_id: z.string().trim().min(1).max(120),
  reason: z.string().trim().min(1).max(2000),
});

const suggestedQuestionSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  reason: z.string().trim().min(1).max(2000),
});

const sourceCountsSchema = z.object({
  horingssvar: z.number().int().min(0),
  stortinget: z.number().int().min(0),
  rss: z.number().int().min(0),
  kommentarer: z.number().int().min(0),
});

export const upsertResearchArgumentMapBodySchema = z
  .object({
    theme: z.string().trim().min(1).max(500),
    week_start: z
      .string()
      .trim()
      .regex(ISO_DATE_RE, 'week_start må være YYYY-MM-DD')
      .refine((value) => {
        const [y, m, d] = value.split('-').map((part) => Number(part));
        if (!y || !m || !d) return false;
        const dt = new Date(Date.UTC(y, m - 1, d));
        return (
          dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
        );
      }, 'week_start er ikke en gyldig dato'),
    arguments_for: z.array(argumentRowSchema).max(40).optional().default([]),
    arguments_against: z.array(argumentRowSchema).max(40).optional().default([]),
    suggested_issues: z.array(suggestedIssueSchema).max(10).optional().default([]),
    suggested_questions: z.array(suggestedQuestionSchema).max(10).optional().default([]),
    source_counts: sourceCountsSchema.optional().default({
      horingssvar: 0,
      stortinget: 0,
      rss: 0,
      kommentarer: 0,
    }),
    model: z.string().trim().min(1).max(200).optional().nullable(),
    run_id: z.string().trim().min(1).max(200).optional().nullable(),
    issue_id: z.string().trim().min(1).max(120).optional().nullable(),
  })
  .strict();

export type UpsertResearchArgumentMapBody = z.infer<typeof upsertResearchArgumentMapBodySchema>;

export const upsertResearchIssueWeeklySummaryBodySchema = z
  .object({
    issue_id: z.string().trim().min(1).max(120),
    iso_week: z
      .string()
      .trim()
      .regex(ISO_WEEK_RE, 'iso_week må være YYYY-Www'),
    summary: z.string().trim().min(1).max(20_000),
    generated_at: z
      .string()
      .trim()
      .datetime({ offset: true, message: 'generated_at må være ISO-8601 med tidssone' }),
    model: z.string().trim().min(1).max(200).optional().nullable(),
    run_id: z.string().trim().min(1).max(200).optional().nullable(),
  })
  .strict();

export type UpsertResearchIssueWeeklySummaryBody = z.infer<
  typeof upsertResearchIssueWeeklySummaryBodySchema
>;

export function parseUpsertResearchArgumentMapBody(
  body: unknown,
): { ok: true; input: UpsertResearchArgumentMapBody } | { ok: false; error: string } {
  const parsed = upsertResearchArgumentMapBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

export function parseUpsertResearchIssueWeeklySummaryBody(
  body: unknown,
): { ok: true; input: UpsertResearchIssueWeeklySummaryBody } | { ok: false; error: string } {
  const parsed = upsertResearchIssueWeeklySummaryBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

export function toRpcPayload(input: UpsertResearchArgumentMapBody): Record<string, unknown> {
  return {
    theme: input.theme,
    week_start: input.week_start,
    arguments_for: input.arguments_for,
    arguments_against: input.arguments_against,
    suggested_issues: input.suggested_issues,
    suggested_questions: input.suggested_questions,
    source_counts: input.source_counts,
    ...(input.model != null ? { model: input.model } : {}),
    ...(input.run_id != null ? { run_id: input.run_id } : {}),
    ...(input.issue_id != null ? { issue_id: input.issue_id } : {}),
  };
}

export function weeklySummaryToRpcPayload(
  input: UpsertResearchIssueWeeklySummaryBody,
): Record<string, unknown> {
  return {
    issue_id: input.issue_id,
    iso_week: input.iso_week,
    summary: input.summary,
    generated_at: input.generated_at,
    ...(input.model != null ? { model: input.model } : {}),
    ...(input.run_id != null ? { run_id: input.run_id } : {}),
  };
}