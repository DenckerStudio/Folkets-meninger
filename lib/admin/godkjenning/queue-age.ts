const NB_DATE = new Intl.RelativeTimeFormat('nb', { numeric: 'auto' });

export function formatQueueAgeLabel(updatedAtIso: string, now = Date.now()): string {
  const updated = Date.parse(updatedAtIso);
  if (!Number.isFinite(updated)) return 'ukjent alder';
  const diffSec = Math.round((updated - now) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return NB_DATE.format(diffSec, 'second');
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return NB_DATE.format(diffMin, 'minute');
  const diffHour = Math.round(diffMin / 60);
  if (Math.abs(diffHour) < 48) return NB_DATE.format(diffHour, 'hour');
  const diffDay = Math.round(diffHour / 24);
  return NB_DATE.format(diffDay, 'day');
}