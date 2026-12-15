import { z } from 'zod';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';

const knownPartiIds = Object.keys(PARTY_LABELS);

export const valgomatPartyPositionStatusFilterSchema = z.enum([
  'utkast',
  'godkjent',
  'avvist',
]);

export type ValgomatPartyPositionStatusFilter = z.infer<
  typeof valgomatPartyPositionStatusFilterSchema
>;

export const valgomatPartyPositionListQuerySchema = z
  .object({
    status: valgomatPartyPositionStatusFilterSchema.default('utkast'),
    parti_id: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value ? value : undefined))
      .refine(
        (value) => value === undefined || knownPartiIds.includes(value),
        'parti_id er ikke en kjent Stortingets parti-id',
      ),
    q: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((value) => (value ? value : undefined)),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  })
  .strict();

export type ValgomatPartyPositionListQuery = z.infer<
  typeof valgomatPartyPositionListQuerySchema
>;

export const VALGOMAT_PARTY_POSITION_ADMIN_ACTIONS = [
  'godkjenn',
  'avvis',
  'tilbakestill_utkast',
] as const;

export type ValgomatPartyPositionAdminAction =
  (typeof VALGOMAT_PARTY_POSITION_ADMIN_ACTIONS)[number];

export function isValgomatPartyPositionAdminAction(
  value: string,
): value is ValgomatPartyPositionAdminAction {
  return (VALGOMAT_PARTY_POSITION_ADMIN_ACTIONS as readonly string[]).includes(value);
}

export const valgomatPartyPositionActionBodySchema = z
  .object({
    /** Ignoreres i DB inntil avvisningsgrunn lagres i egen kolonne. */
    begrunnelse: z.string().trim().max(2000).optional(),
  })
  .strict();

export type ValgomatPartyPositionActionBody = z.infer<
  typeof valgomatPartyPositionActionBodySchema
>;

export function parseValgomatPartyPositionListQuery(
  params: Record<string, string | undefined>,
):
  | { ok: true; input: ValgomatPartyPositionListQuery }
  | { ok: false; error: string } {
  const parsed = valgomatPartyPositionListQuerySchema.safeParse({
    status: params.status ?? 'utkast',
    parti_id: params.parti_id,
    q: params.q,
    limit: params.limit,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldige filter'}` };
  }
  return { ok: true, input: parsed.data };
}

export function parseValgomatPartyPositionActionBody(
  body: unknown,
):
  | { ok: true; input: ValgomatPartyPositionActionBody }
  | { ok: false; error: string } {
  const parsed = valgomatPartyPositionActionBodySchema.safeParse(body ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}