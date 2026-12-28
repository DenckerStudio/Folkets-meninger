import type { NotificationFrequency } from '@/lib/notifications/channels';

export const EMAIL_FREQUENCY_UI_OPTIONS: Array<{
  id: NotificationFrequency;
  label: string;
  description: string;
}> = [
  { id: 'realtime', label: 'Med en gang', description: 'Én e-post per varsel.' },
  { id: 'daily', label: 'Daglig sammendrag', description: 'Én e-post per dag.' },
  { id: 'weekly', label: 'Ukentlig sammendrag', description: 'Én e-post per uke.' },
];