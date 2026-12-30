import { z } from 'zod';
import type { UpsertDebateSummaryBody } from '@/lib/research/debate-summaries/ops-schema';

const storedArgumentSchema = z.object({
  text: z.string(),
  approx_comment_count: z.string().optional(),
});

const storedStandpointSchema = z.object({
  label: z.string(),
  approx_comment_count: z.string(),
  stance: z.enum(['for', 'against', 'nuanced']).optional(),
  share_pct: z.number().optional(),
  arguments_for: z.array(storedArgumentSchema).optional().default([]),
  arguments_against: z.array(storedArgumentSchema).optional().default([]),
});

const storedStandpointsSchema = z.array(storedStandpointSchema);

export function parseStoredDebateStandpoints(
  raw: unknown,
): UpsertDebateSummaryBody['standpoints'] | null {
  const parsed = storedStandpointsSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data.map((row) => ({
    label: row.label.trim(),
    approx_comment_count: row.approx_comment_count.trim(),
    ...(row.stance ? { stance: row.stance } : {}),
    ...(row.share_pct != null ? { share_pct: row.share_pct } : {}),
    arguments_for: row.arguments_for.map((arg) => ({
      text: arg.text,
      ...(arg.approx_comment_count ? { approx_comment_count: arg.approx_comment_count } : {}),
    })),
    arguments_against: row.arguments_against.map((arg) => ({
      text: arg.text,
      ...(arg.approx_comment_count ? { approx_comment_count: arg.approx_comment_count } : {}),
    })),
  }));
}