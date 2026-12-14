import { z } from 'zod';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const argumentRowSchema = z.object({
  argument: z.string().trim().min(1).max(2000),
  count: z.number().int().min(0),
  delta: z.number().int(),
  source_types: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
});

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