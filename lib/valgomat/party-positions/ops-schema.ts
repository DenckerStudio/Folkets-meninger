import { z } from 'zod';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';
import { VALGOMAT_PARTY_POSITION_KILDE_TYPES } from '@/lib/valgomat/party-positions/source-weight';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const knownPartiIds = Object.keys(PARTY_LABELS) as [string, ...string[]];

export const valgomatPartyPositionKildetypeSchema = z.enum(VALGOMAT_PARTY_POSITION_KILDE_TYPES);

export const valgomatStandpunktSchema = z.union([
  z.number().int().min(-2).max(2),
  z.literal('ukjent'),
]);

export const valgomatPartyPositionIngestRowSchema = z
  .object({
    parti_id: z
      .string()
      .trim()
      .min(1)
      .max(16)
      .refine((id) => knownPartiIds.includes(id), 'parti_id er ikke en kjent Stortingets parti-id'),
    pastand_id: z.string().uuid(),
    standpunkt: valgomatStandpunktSchema,
    kildetype: z.string().trim().min(1).max(80),
    kilde_url: z.string().trim().url().max(4000),
    sitat: z.string().trim().min(1).max(8000),
    kildetekst: z.string().trim().min(1).max(200_000),
    dato: z
      .string()
      .trim()
      .regex(ISO_DATE_RE, 'dato må være YYYY-MM-DD')
      .refine((value) => {
        const [y, m, d] = value.split('-').map((part) => Number(part));
        if (!y || !m || !d) return false;
        const dt = new Date(Date.UTC(y, m - 1, d));
        return (
          dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
        );
      }, 'dato er ikke en gyldig dato')
      .optional()
      .nullable(),
    konfidens: z.number().min(0).max(1),
  })
  .strict();

export const valgomatPartyPositionsBatchBodySchema = z
  .object({
    items: z.array(valgomatPartyPositionIngestRowSchema).min(1).max(200),
  })
  .strict();

export type ValgomatPartyPositionIngestRow = z.infer<typeof valgomatPartyPositionIngestRowSchema>;
export type ValgomatPartyPositionsBatchBody = z.infer<typeof valgomatPartyPositionsBatchBodySchema>;

export function parseValgomatPartyPositionsBatchBody(
  body: unknown,
): { ok: true; input: ValgomatPartyPositionsBatchBody } | { ok: false; error: string } {
  const parsed = valgomatPartyPositionsBatchBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

export function standpunktToDbColumns(
  standpunkt: z.infer<typeof valgomatStandpunktSchema>,
): { standpunkt_score: number | null; standpunkt_unknown: boolean } {
  if (standpunkt === 'ukjent') {
    return { standpunkt_score: null, standpunkt_unknown: true };
  }
  return { standpunkt_score: standpunkt, standpunkt_unknown: false };
}