import { formatMediumDateTime } from '@/lib/format/date';

export function formatWhen(iso: string): string {
  if (!iso) return '';
  return formatMediumDateTime(iso);
}
