import { z } from 'zod';
import { TOPIC_EXTERNAL_SIGNAL_KINDS } from '@/lib/polls/threshold/external-signals/types';

const httpsUrlSchema = z
  .string()
  .trim()
  .url('url må være en gyldig URL')
  .max(4000)
  .refine((value) => value.startsWith('https://'), 'url må bruke https');

const isoDateTimeSchema = z
  .string()
  .trim()
  .datetime({ offset: true, message: 'Må være ISO-8601 med tidssone' });

export const topicExternalSignalItemSchema = z
  .object({
    kind: z.enum(TOPIC_EXTERNAL_SIGNAL_KINDS),
    external_id: z.string().trim().min(1).max(500),
    title: z.string().trim().min(1).max(2000),
    url: httpsUrlSchema,
    source: z.string().trim().min(1).max(500),
    published_at: isoDateTimeSchema,
    deadline_at: isoDateTimeSchema.nullable().optional(),
    related_issue_ids: z
      .array(z.string().trim().min(1).max(64))
      .max(64)
      .nullable()
      .optional(),
  })
  .strict()
  .transform((value) => ({
    ...value,
    deadline_at: value.deadline_at ?? null,
    related_issue_ids: value.related_issue_ids ?? null,
  }));

export const topicExternalSignalsBatchBodySchema = z
  .object({
    items: z.array(topicExternalSignalItemSchema).min(1).max(100),
  })
  .strict();

export type TopicExternalSignalItem = z.infer<typeof topicExternalSignalItemSchema>;
export type TopicExternalSignalsBatchBody = z.infer<typeof topicExternalSignalsBatchBodySchema>;

export function parseTopicExternalSignalsBatchBody(
  body: unknown,
): { ok: true; input: TopicExternalSignalsBatchBody } | { ok: false; error: string } {
  const parsed = topicExternalSignalsBatchBodySchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    return { ok: false, error: `${path}${issue?.message ?? 'Ugyldig body'}` };
  }
  return { ok: true, input: parsed.data };
}

/** Unik upsert-nøkkel i databasen og i batch. */
export function topicExternalSignalUpsertKey(kind: string, externalId: string): string {
  return `${kind}\0${externalId}`;
}