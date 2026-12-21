import { z } from 'zod';
import { topicExternalSignalItemSchema } from '@/lib/polls/threshold/external-signals/ops-schema';

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'air_date må være YYYY-MM-DD');

const tvNrkSourceUrlSchema = z
  .string()
  .trim()
  .url('source_url må være en gyldig URL')
  .max(4000)
  .refine((value) => value.startsWith('https://tv.nrk.no/'), 'source_url må peke til tv.nrk.no');

export const debattenAppearanceSchema = z
  .object({
    politician_id: z.string().trim().min(1).max(64),
    source: z.string().trim().min(1).max(64).default('nrk_debatten'),
    episode_prf_id: z.string().trim().min(1).max(200),
    episode_title: z.string().trim().min(1).max(2000),
    air_date: isoDateSchema,
    topic: z.string().trim().min(1).max(500),
    summary_stance: z.string().trim().min(1).max(8000),
    source_url: tvNrkSourceUrlSchema,
  })
  .strict();

export const debattenIngestSignalSchema = topicExternalSignalItemSchema.refine(
  (item) => item.kind === 'nrk_debatten',
  { message: 'signal.kind må være nrk_debatten', path: ['kind'] },
);

export const debattenIngestBodySchema = z
  .object({
    appearances: z.array(debattenAppearanceSchema).min(1).max(200),
    signal: debattenIngestSignalSchema.optional(),
  })
  .strict();

export type DebattenAppearance = z.infer<typeof debattenAppearanceSchema>;
export type DebattenIngestSignal = z.infer<typeof debattenIngestSignalSchema>;
export type DebattenIngestBody = z.infer<typeof debattenIngestBodySchema>;

export function parseDebattenIngestBody(
  body: unknown,
): { ok: true; input: DebattenIngestBody } | { ok: false; error: string } {
  const parsed = debattenIngestBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

/** Unik upsert-nøkkel i databasen og i batch. */
export function debattenAppearanceUpsertKey(item: Pick<DebattenAppearance, 'politician_id' | 'source' | 'episode_prf_id' | 'topic'>): string {
  return `${item.politician_id}\0${item.source}\0${item.episode_prf_id}\0${item.topic}`;
}