import { z } from 'zod';
import { SITE_FEEDBACK_CATEGORIES, SITE_FEEDBACK_STATUSES } from '@/lib/admin/site-feedback/constants';

export const adminSiteFeedbackListQuerySchema = z
  .object({
    status: z.enum(['all', ...SITE_FEEDBACK_STATUSES]).optional(),
    category: z.enum(['all', ...SITE_FEEDBACK_CATEGORIES]).optional(),
    page: z.coerce.number().int().min(1).max(10_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const adminSiteFeedbackPatchSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(SITE_FEEDBACK_STATUSES),
  })
  .strict();

export type AdminSiteFeedbackListQuery = z.infer<typeof adminSiteFeedbackListQuerySchema>;
export type AdminSiteFeedbackPatchBody = z.infer<typeof adminSiteFeedbackPatchSchema>;