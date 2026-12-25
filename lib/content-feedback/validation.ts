import { z } from 'zod';
import {
  ADMIN_CONTENT_FEEDBACK_TYPES,
  CONTENT_FEEDBACK_ASPECT_KEYS,
  CONTENT_FEEDBACK_REASON_TAGS,
  hasNegativeAspect,
} from '@/lib/content-feedback/constants';
import { isValidContentId } from '@/lib/content-feedback/content-id';
import type { ContentFeedbackAspects, ContentFeedbackVerdict } from '@/lib/content-feedback/types';

const aspectValueSchema = z.union([z.literal('+'), z.literal('-'), z.null()]).optional();

const aspectsSchema = z
  .object(
    Object.fromEntries(
      CONTENT_FEEDBACK_ASPECT_KEYS.map((key) => [key, aspectValueSchema]),
    ) as Record<(typeof CONTENT_FEEDBACK_ASPECT_KEYS)[number], typeof aspectValueSchema>,
  )
  .partial()
  .optional()
  .transform((value) => (value ?? {}) as ContentFeedbackAspects);

const reasonTagSchema = z.enum(
  CONTENT_FEEDBACK_REASON_TAGS.map((item) => item.tag) as [
    (typeof CONTENT_FEEDBACK_REASON_TAGS)[number]['tag'],
    ...(typeof CONTENT_FEEDBACK_REASON_TAGS)[number]['tag'][],
  ],
);

export const adminContentFeedbackBodySchema = z
  .object({
    content_type: z.enum(ADMIN_CONTENT_FEEDBACK_TYPES),
    content_id: z.string().trim().min(1).max(200),
    verdict: z.enum(['approve', 'reject']),
    aspects: aspectsSchema,
    reason_tags: z
      .array(reasonTagSchema)
      .max(20)
      .optional()
      .default([])
      .transform((tags) => [...new Set(tags)]),
    note: z
      .string()
      .max(1000)
      .optional()
      .nullable()
      .transform((value) => {
        if (value == null) return null;
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : null;
      }),
    scheduled_publish_at: z.string().datetime().optional().nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!isValidContentId(data.content_type, data.content_id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Ugyldig content_id for innholdstype',
        path: ['content_id'],
      });
    }
    if (
      data.content_type === 'blog_post' &&
      data.verdict === 'approve' &&
      data.scheduled_publish_at
    ) {
      const ms = Date.parse(data.scheduled_publish_at);
      if (Number.isNaN(ms) || ms <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Planlagt tidspunkt må ligge i fremtiden',
          path: ['scheduled_publish_at'],
        });
      }
    }
  });

export type AdminContentFeedbackBody = z.infer<typeof adminContentFeedbackBodySchema>;

export function rejectionRequiresDetail(
  verdict: ContentFeedbackVerdict,
  aspects: ContentFeedbackAspects,
  reasonTags: string[],
): boolean {
  if (verdict !== 'reject') return false;
  return hasNegativeAspect(aspects) || reasonTags.length > 0;
}

export function validateRejectionDetail(
  verdict: ContentFeedbackVerdict,
  aspects: ContentFeedbackAspects,
  reasonTags: string[],
): string | null {
  if (!rejectionRequiresDetail(verdict, aspects, reasonTags)) {
    if (verdict === 'reject') {
      return 'Ved avvisning må minst ett aspekt merkes med tommel ned eller minst én grunn velges.';
    }
  }
  return null;
}
