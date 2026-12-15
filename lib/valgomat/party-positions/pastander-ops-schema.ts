import { z } from 'zod';

export const valgomatPastanderOpsListQuerySchema = z
  .object({
    stortinget_issue_id: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value ? value : undefined)),
    limit: z.coerce.number().int().min(1).max(200).default(200),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export type ValgomatPastanderOpsListQuery = z.infer<typeof valgomatPastanderOpsListQuerySchema>;

export function parseValgomatPastanderOpsListQuery(
  params: Record<string, string | undefined>,
):
  | { ok: true; input: ValgomatPastanderOpsListQuery }
  | { ok: false; error: string } {
  const parsed = valgomatPastanderOpsListQuerySchema.safeParse({
    stortinget_issue_id: params.stortinget_issue_id,
    limit: params.limit,
    offset: params.offset,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldige parametre'}` };
  }
  return { ok: true, input: parsed.data };
}