import { z } from 'zod';
import {
  isSafeAdminNotificationRelativeUrl,
  resolveAdminNotificationUrlOrigin,
} from '@/lib/admin/notifications/sw-client';

export const ADMIN_NOTIFICATION_TYPES = [
  'approval',
  'blog',
  'new_user',
  'ops_error',
  'newsletter',
] as const;

export type AdminNotificationType = (typeof ADMIN_NOTIFICATION_TYPES)[number];

export const ADMIN_NOTIFICATION_SEVERITIES = ['info', 'warning', 'error'] as const;

export type AdminNotificationSeverity = (typeof ADMIN_NOTIFICATION_SEVERITIES)[number];

export const notifyAdminInputSchema = z.object({
  type: z.enum(ADMIN_NOTIFICATION_TYPES),
  severity: z.enum(ADMIN_NOTIFICATION_SEVERITIES),
  title: z.string().trim().min(1).max(500),
  body: z.string().trim().min(1).max(8000),
  url: z
    .union([
      z
        .string()
        .trim()
        .max(2000)
        .refine(
          (value) => isSafeAdminNotificationRelativeUrl(value, resolveAdminNotificationUrlOrigin()),
          {
            message: 'url må være en relativ sti som starter med /',
          },
        ),
      z.null(),
      z.literal(''),
    ])
    .optional()
    .transform((value) => {
      if (value == null || value === '') return null;
      return value;
    }),
});

export type NotifyAdminInput = z.infer<typeof notifyAdminInputSchema>;

export type StoredAdminNotification = NotifyAdminInput & {
  id: string;
  read_at: string | null;
  created_at: string;
  url: string | null;
};

export const adminNotificationPreferencesPatchSchema = z.object({
  preferences: z
    .array(
      z.object({
        type: z.enum(ADMIN_NOTIFICATION_TYPES),
        enabled: z.boolean(),
      }),
    )
    .min(1)
    .max(ADMIN_NOTIFICATION_TYPES.length),
});

export type AdminNotificationPreferenceRow = {
  type: AdminNotificationType;
  enabled: boolean;
};

export const pushSubscribeBodySchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  userAgent: z.string().max(500).optional(),
});

export const pushUnsubscribeBodySchema = z.object({
  endpoint: z.string().url(),
});