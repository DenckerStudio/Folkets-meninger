import { z } from 'zod';

export const valgomatPastanderAdminListQuerySchema = z
  .object({
    aktiv: z
      .enum(['true', 'false', 'alle'])
      .optional()
      .default('true')
      .transform((value) => value as 'true' | 'false' | 'alle'),
    stortinget_issue_id: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value ? value : undefined)),
    q: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((value) => (value ? value : undefined)),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export type ValgomatPastanderAdminListQuery = z.infer<
  typeof valgomatPastanderAdminListQuerySchema
>;

export const valgomatPastanderCreateBodySchema = z
  .object({
    stortinget_issue_id: z.string().trim().min(1).max(32),
    tekst: z.string().trim().min(1).max(4000),
  })
  .strict();

export const valgomatPastanderUpdateBodySchema = z
  .object({
    stortinget_issue_id: z.string().trim().min(1).max(32).optional(),
    tekst: z.string().trim().min(1).max(4000).optional(),
  })
  .strict()
  .refine((value) => value.stortinget_issue_id !== undefined || value.tekst !== undefined, {
    message: 'Minst ett felt må oppdateres',
  });

export type ValgomatPastanderCreateBody = z.infer<typeof valgomatPastanderCreateBodySchema>;
export type ValgomatPastanderUpdateBody = z.infer<typeof valgomatPastanderUpdateBodySchema>;

export function parseValgomatPastanderAdminListQuery(
  params: Record<string, string | undefined>,
):
  | { ok: true; input: ValgomatPastanderAdminListQuery }
  | { ok: false; error: string } {
  const parsed = valgomatPastanderAdminListQuerySchema.safeParse({
    aktiv: params.aktiv,
    stortinget_issue_id: params.stortinget_issue_id,
    q: params.q,
    limit: params.limit,
    offset: params.offset,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldige filter'}` };
  }
  return { ok: true, input: parsed.data };
}

export function parseValgomatPastanderCreateBody(
  body: unknown,
): { ok: true; input: ValgomatPastanderCreateBody } | { ok: false; error: string } {
  const parsed = valgomatPastanderCreateBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

export function parseValgomatPastanderUpdateBody(
  body: unknown,
): { ok: true; input: ValgomatPastanderUpdateBody } | { ok: false; error: string } {
  const parsed = valgomatPastanderUpdateBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}