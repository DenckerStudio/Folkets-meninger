import type { AdminNotificationType } from '@/lib/admin/notifications/types';

export const ADMIN_NOTIFICATION_TYPE_LABELS_NB: Record<AdminNotificationType, string> = {
  approval: 'Godkjenning',
  blog: 'Blogg',
  new_user: 'Ny bruker',
  ops_error: 'Driftsfeil',
  newsletter: 'Nyhetsbrev',
};