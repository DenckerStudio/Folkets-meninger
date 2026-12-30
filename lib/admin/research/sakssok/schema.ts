import { z } from 'zod';

export const SAKSSOK_SUB_SEARCH_IDS = [
  'gjeldende_rett',
  'myndighet',
  'stortinget',
  'eu_eos',
  'argumenter',
] as const;

export type SakssokSubSearchId = (typeof SAKSSOK_SUB_SEARCH_IDS)[number];

export const sakssokSubSearchSchema = z.object({
  id: z.enum(SAKSSOK_SUB_SEARCH_IDS),
  label: z.string().min(1),
  query: z.string().min(1).max(200),
  enabled: z.boolean(),
  status: z.enum(['pending', 'running', 'done', 'skipped', 'failed']).optional(),
  hit_count: z.number().int().nonnegative().optional(),
});

export type SakssokSubSearch = z.infer<typeof sakssokSubSearchSchema>;

export const sakssokClaimSchema = z.object({
  text: z.string().min(1),
  url: z.string().url(),
  date: z.string().min(4),
  verified: z.boolean(),
  source_label: z.string().min(1).optional(),
  flag: z.string().optional(),
  holder_kind: z
    .enum(['politiker', 'parti', 'etat', 'regjering', 'organisasjon', 'media', 'annet'])
    .optional(),
  /** Direkte eller indirekte argument i hovedlistene; utelatt betraktes som direkte. */
  argument_relevance: z.enum(['direct', 'indirect']).optional(),
});

export type SakssokClaim = z.infer<typeof sakssokClaimSchema>;

export const sakssokRegulationSchema = z.object({
  reference: z.string().min(1),
  excerpt: z.string().min(1),
  url: z.string().url(),
  date: z.string().min(4),
  attribution: z.literal('Lovdata (NLOD 2.0)').optional(),
  unreadable: z.boolean().optional(),
});

export const sakssokTimelineItemSchema = z.object({
  date: z.string().min(4),
  label: z.string().min(1),
  url: z.string().url(),
  source_label: z.string().optional(),
});

export const sakssokSourceFetchDiagnosticSchema = z.object({
  url: z.string().url(),
  chars: z.number().int().nonnegative(),
  unreadable: z.boolean(),
  strategy: z.string().min(1),
  note: z.string().optional(),
});

export const sakssokArgumentExtractionDiagnosticSchema = z.object({
  attempted_sources: z.number().int().nonnegative(),
  sources_with_text: z.number().int().nonnegative(),
  extracted_for: z.number().int().nonnegative(),
  extracted_against: z.number().int().nonnegative(),
  empty_extractions: z.number().int().nonnegative(),
  failed_extractions: z.number().int().nonnegative(),
  skipped_unreadable: z.number().int().nonnegative(),
  note: z.string().nullable().optional(),
});

export const sakssokDossierSchema = z.object({
  status_summary: z.string().min(1),
  regulation: sakssokRegulationSchema.nullable(),
  arguments_for: z.array(sakssokClaimSchema),
  arguments_against: z.array(sakssokClaimSchema),
  /** Utsagn klassifisert som «none» — vises under «Andre utsagn fra kildene». */
  arguments_other: z.array(sakssokClaimSchema).optional(),
  positions: z.array(sakssokClaimSchema),
  timeline: z.array(sakssokTimelineItemSchema),
  claims_without_date: z.array(sakssokClaimSchema).optional(),
  argument_proposition: z.string().min(8).max(200).optional(),
  arguments_extraction_note: z.string().nullable().optional(),
  fetch_diagnostics: z.array(sakssokSourceFetchDiagnosticSchema).optional(),
  argument_extraction: sakssokArgumentExtractionDiagnosticSchema.optional(),
  gaps: z.array(z.string()),
  missing_counterpart: z.string().nullable(),
  generated_at: z.string(),
});

export type SakssokDossier = z.infer<typeof sakssokDossierSchema>;
export type SakssokSourceFetchDiagnostic = z.infer<typeof sakssokSourceFetchDiagnosticSchema>;
export type SakssokArgumentExtractionDiagnostic = z.infer<
  typeof sakssokArgumentExtractionDiagnosticSchema
>;

export const sakssokProgressSchema = z.object({
  phase: z.string().optional(),
  completed_sub_searches: z.number().int().nonnegative().optional(),
  total_sub_searches: z.number().int().nonnegative().optional(),
  message: z.string().optional(),
});

export type SakssokProgress = z.infer<typeof sakssokProgressSchema>;

export const sakssokFactReceiptSchema = z.object({
  schema: z.literal('fm-admin-sakssok-fact-receipt-v1'),
  sources_used: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      domain: z.string().optional(),
      source_type: z.string().optional(),
      fetched_at: z.string().optional(),
      unreadable: z.boolean().optional(),
    }),
  ),
  verified_claims: z.number().int().nonnegative(),
  flagged_claims: z.number().int().nonnegative(),
  missing_counterpart: z.boolean(),
  notes: z.array(z.string()),
});

export type SakssokFactReceipt = z.infer<typeof sakssokFactReceiptSchema>;