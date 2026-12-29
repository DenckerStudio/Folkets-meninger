import { z } from 'zod';
import { PUBLISHING_SOME_CHANNELS, normalizeHashtags } from '@/lib/admin/publishing-studio/channels';
import { PUBLISHING_WORKFLOW_STATUSES } from '@/lib/admin/publishing-studio/draft-state';
import { PUBLISHING_WORKFLOW_STATUSES_CLIENT } from '@/lib/admin/publishing-studio/workflow-patch';
import { validateWeeklySourcesBlogUrls } from '@/lib/admin/publishing-studio/newsletter-blog-url-dedupe';

const clientWorkflowStatusSchema = z.enum(PUBLISHING_WORKFLOW_STATUSES_CLIENT);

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

/** Felter uten Zod-defaults — brukes av PATCH slik at delvise oppdateringer ikke fyller tomme standarder. */
const someDraftCoreSchema = z.object({
  channel: z.enum(PUBLISHING_SOME_CHANNELS),
  body_text: z.string().max(8000),
  link_url: optionalHttpUrl,
  hashtags: z.array(z.string().max(80)).max(12),
  related_kind: relatedKindSchema,
  related_id: z.string().max(200).nullable().optional(),
  related_title: z.string().max(300).nullable().optional(),
  workflow_status: clientWorkflowStatusSchema,
  scheduled_at: z.string().datetime().nullable().optional(),
});

export const someDraftCreateSchema = someDraftCoreSchema
  .partial({ body_text: true, hashtags: true, workflow_status: true })
  .extend({
    channel: z.enum(PUBLISHING_SOME_CHANNELS),
    body_text: z.string().max(8000).optional().default(''),
    hashtags: z.array(z.string().max(80)).max(12).optional().default([]),
    workflow_status: clientWorkflowStatusSchema.optional().default('draft'),
  });

const someThreadPartSchema = z.object({
  partIndex: z.number().int().min(0),
  bodyText: z.string().max(4000),
});

export const someDraftPatchSchema = someDraftCoreSchema
  .partial()
  .extend({
    postiz_draft_ref: z.string().max(200).nullable().optional(),
    thread_parts: z.array(someThreadPartSchema).max(6).optional(),
    case_key: z.string().max(200).nullable().optional(),
    quality_gate: z.record(z.string(), z.unknown()).optional(),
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

const newsletterDraftCoreSchema = z.object({
  subject: z.string().max(200),
  preheader: z.string().max(200),
  intro_text: z.string().max(8000),
  body_html: z.string().max(120_000).optional(),
  weekly_sources: z.record(z.string(), z.unknown()).optional(),
  items: z.array(newsletterItemSchema).max(24),
  workflow_status: clientWorkflowStatusSchema,
  scheduled_at: z.string().datetime().nullable().optional(),
});

export const newsletterDraftCreateSchema = newsletterDraftCoreSchema
  .partial({
    subject: true,
    preheader: true,
    intro_text: true,
    body_html: true,
    weekly_sources: true,
    items: true,
    workflow_status: true,
  })
  .extend({
    subject: z.string().max(200).optional().default(''),
    preheader: z.string().max(200).optional().default(''),
    intro_text: z.string().max(8000).optional().default(''),
    body_html: z.string().max(120_000).optional().default(''),
    weekly_sources: z.record(z.string(), z.unknown()).optional().default({}),
    items: z.array(newsletterItemSchema).max(24).optional().default([]),
    workflow_status: clientWorkflowStatusSchema.optional().default('draft'),
  });

export const newsletterDraftPatchSchema = newsletterDraftCoreSchema
  .partial()
  .extend({
    listmonk_campaign_ref: z.string().max(200).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'Tom oppdatering' });

/** Kun utkastkøen: godkjenn eller avvis et utkast som ligger til godkjenning. */
export const publishingDraftGodkjenningPatchSchema = z
  .object({
    workflow_status: z.enum(['godkjent', 'avvist']),
  })
  .strict();

export const weeklyListmonkSyncSchema = z.object({
  newsletter_draft_id: z.string().uuid(),
});

/** n8n → fm-web: ukentlig nyhetsbrev til utkastkø (aldri Listmonk her). */
export const weeklyNewsletterOpsIngestSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    subject: z.string().trim().min(4).max(300),
    preheader: z.string().trim().max(500).optional().default(''),
    body_html: z.string().trim().min(40).max(500_000),
    weekly_sources: z.record(z.string(), z.unknown()).optional(),
    internal_fact_receipt: z.record(z.string(), z.unknown()).optional().default({}),
    week_key: z.string().trim().min(4).max(120),
  })
  .strict()
  .superRefine((value, ctx) => {
    const blogUrlsError = validateWeeklySourcesBlogUrls(value.weekly_sources ?? null);
    if (blogUrlsError) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: blogUrlsError,
        path: ['weekly_sources', 'blog_urls'],
      });
    }
  });

export function sanitizeSomeHashtagsInput(raw: string[] | undefined): string[] {
  return normalizeHashtags(raw ?? []);
}

/** Lesbar norsk feilmelding for API-validering av SoMe-utkast. */
export function formatSomeDraftValidationError(error: z.ZodError): string {
  const fieldErrors = error.flatten().fieldErrors as Partial<
    Record<'link_url' | 'scheduled_at' | 'channel' | 'body_text', string[] | undefined>
  >;
  if (fieldErrors.link_url?.length) {
    return 'Lenken må være en fullstendig http- eller https-adresse.';
  }
  if (fieldErrors.scheduled_at?.length) {
    return 'Planlagt tid er ugyldig. Velg dato og klokkeslett på nytt (Europe/Oslo).';
  }
  if (fieldErrors.channel?.length) {
    return 'Ugyldig SoMe-kanal.';
  }
  if (fieldErrors.body_text?.length) {
    return 'Teksten er for lang (maks 8000 tegn).';
  }
  return 'Ugyldig utkast — sjekk feltene og prøv igjen.';
}