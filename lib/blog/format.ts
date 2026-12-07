import { formatLongDate } from '@/lib/format/date';

export function formatBlogDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return formatLongDate(iso);
}
