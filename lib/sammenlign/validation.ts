import { z } from 'zod';
import { PARTY_LABELS } from '@/lib/stortinget-votering-rag';

export const SAMMENLIGN_MAX_ENTITIES = 3;
export const SAMMENLIGN_MIN_ENTITIES = 2;

const PARTY_CODE_ALIASES: Record<string, string> = {
  AP: 'A',
  FRP: 'FrP',
  KRF: 'KrF',
};

export function normalizePartyCode(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed in PARTY_LABELS) return trimmed;

  const alias = PARTY_CODE_ALIASES[trimmed.toUpperCase()];
  if (alias && alias in PARTY_LABELS) return alias;

  const upper = trimmed.toUpperCase();
  for (const key of Object.keys(PARTY_LABELS)) {
    if (key.toUpperCase() === upper) return key;
  }
  return null;
}

const partyIdSchema = z
  .string()
  .trim()
  .transform((id) => normalizePartyCode(id))
  .refine((id): id is string => Boolean(id && id in PARTY_LABELS), { message: 'Ugyldig parti' });

const politikerIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/, 'Ugyldig politiker-id');

export const sammenlignQuerySchema = z.object({
  mode: z.enum(['partier', 'politikere']),
  ids: z
    .string()
    .trim()
    .min(1)
    .transform((raw) =>
      raw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string())
        .min(SAMMENLIGN_MIN_ENTITIES, 'Velg minst to')
        .max(SAMMENLIGN_MAX_ENTITIES, 'Maks tre om gangen'),
    ),
});

export type SammenlignQuery = z.infer<typeof sammenlignQuerySchema>;

export function normalizeSammenlignIds(mode: SammenlignQuery['mode'], ids: string[]): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    const normalized =
      mode === 'partier' ? (normalizePartyCode(id) ?? id.trim()) : id.trim().toUpperCase();
    const key = normalized.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(normalized);
  }
  return unique;
}

export function validateEntityIds(
  mode: SammenlignQuery['mode'],
  ids: string[],
): { ok: true; ids: string[] } | { ok: false; error: string } {
  const schema = mode === 'partier' ? partyIdSchema : politikerIdSchema;
  const normalized = normalizeSammenlignIds(mode, ids);
  for (const id of normalized) {
    const parsed = schema.safeParse(id);
    if (!parsed.success) {
      return { ok: false, error: mode === 'partier' ? 'Ugyldig parti i listen' : 'Ugyldig politiker i listen' };
    }
  }
  if (normalized.length < SAMMENLIGN_MIN_ENTITIES) {
    return { ok: false, error: 'Velg minst to for sammenligning' };
  }
  return { ok: true, ids: normalized };
}

export function parseSammenlignSearchParams(
  searchParams: URLSearchParams,
):
  | { ok: true; mode: SammenlignQuery['mode']; ids: string[] }
  | { ok: false; error: string } {
  const parsed = sammenlignQuerySchema.safeParse({
    mode: searchParams.get('mode') ?? undefined,
    ids: searchParams.get('ids') ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: 'Ugyldige søkeparametre' };
  }
  const validated = validateEntityIds(parsed.data.mode, parsed.data.ids);
  if (!validated.ok) return validated;
  return { ok: true, mode: parsed.data.mode, ids: validated.ids };
}