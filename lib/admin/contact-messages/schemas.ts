import { z } from 'zod';
import {
  CONTACT_MESSAGE_CATEGORIES,
  CONTACT_MESSAGE_STATUSES,
} from '@/lib/admin/contact-messages/constants';
import { HENVENDELSE_WORKFLOW_FILTERS } from '@/lib/admin/henvendelser/workflow-status';

export const adminContactMessageListQuerySchema = z
  .object({
    status: z.enum(['all', ...CONTACT_MESSAGE_STATUSES]).optional(),
    workflow: z.enum(HENVENDELSE_WORKFLOW_FILTERS).optional(),
    page: z.coerce.number().int().min(1).max(10_000).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

export const adminContactMessagePatchSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(CONTACT_MESSAGE_STATUSES).optional(),
    admin_notes: z.string().max(4000).nullable().optional(),
  })
  .strict()
  .refine((value) => value.status !== undefined || value.admin_notes !== undefined, {
    message: 'Mangler felt å oppdatere',
  });

export type AdminContactMessageListQuery = z.infer<typeof adminContactMessageListQuerySchema>;
export type AdminContactMessagePatchBody = z.infer<typeof adminContactMessagePatchSchema>;