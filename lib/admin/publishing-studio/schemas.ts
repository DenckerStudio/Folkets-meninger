import { z } from 'zod';
import { PUBLISHING_SOME_CHANNELS, normalizeHashtags } from '@/lib/admin/publishing-studio/channels';
import { PUBLISHING_WORKFLOW_STATUSES } from '@/lib/admin/publishing-studio/draft-state';

const relatedKindSchema = z
  .enum(['blog', 'sak', 'ord_vs_handling', 'debatten', 'search'])
  .nullable()
  .optional();

const optionalHttpUrl = z.preprocess(
  (value) => {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  },
  z.string().url().max(2000).nullable().optional(),
);

export const someDraftCreateSchema = z.object({
  channel: z.enum(PUBLISHING_SOME_CHANNELS),
  body_text: z.string().max(8000).optional().default(''),
  link_url: optionalHttpUrl,
  hashtags: z.array(z.string().max(80)).max(12).optional().default([]),
  related_kind: relatedKindSchema,
  related_id: z.string().max(200).nullable().optional(),
  related_title: z.string().max(300).nullable().optional(),
  workflow_status: z.enum(PUBLISHING_WORKFLOW_STATUSES).optional().default('draft'),
  scheduled_at: z.string().datetime().nullable().optional(),
});

export const someDraftPatchSchema = someDraftCreateSchema
  .partial()
  .extend({
    postiz_draft_ref: z.string().max(200).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Tom oppdatering' });

export const newsletterItemSchema = z.object({
  id: z.string().min(1).max(80),
  kind: z.enum(['blog', 'sak', 'custom']),
  title: z.string().min(1).max(300),
  url: z.string().url().max(2000),
  teaser: z.string().max(500).nullable().optional(),
  eventDate: z.string().max(80).nullable().optional(),
});

export const newsletterDraftCreateSchema = z.object({
  subject: z.string().max(200).optional().default(''),
  preheader: z.string().max(200).optional().default(''),
  intro_text: z.string().max(8000).optional().default(''),
  items: z.array(newsletterItemSchema).max(24).optional().default([]),
  workflow_status: z.enum(PUBLISHING_WORKFLOW_STATUSES).optional().default('draft'),
  scheduled_at: z.string().datetime().nullable().optional(),
});

export const newsletterDraftPatchSchema = newsletterDraftCreateSchema
  .partial()
  .extend({
    listmonk_campaign_ref: z.string().max(200).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Tom oppdatering' });

export function sanitizeSomeHashtagsInput(raw: string[] | undefined): string[] {
  return normalizeHashtags(raw ?? []);
}