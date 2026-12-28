import { formatDate } from '@/lib/format/date';

export function formatDayHeading(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
}