const OSLO_TZ = 'Europe/Oslo';

/** Viser tidspunkt for «Sist oppdatert» i norsk format (Europe/Oslo). */
export function formatSystemHealthUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('nb-NO', {
    timeZone: OSLO_TZ,
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
}

export function formatIntNb(value: number): string {
  return new Intl.NumberFormat('nb-NO').format(value);
}

export function formatCountWithCap(count: number, capped: boolean): string {
  if (!capped) return formatIntNb(count);
  return `${formatIntNb(count)}+`;
}

export function n8nStatusLabel(status: string): string {
  switch (status) {
    case 'success':
      return 'Vellykket';
    case 'error':
      return 'Feilet';
    case 'running':
      return 'Kjører';
    case 'waiting':
      return 'Venter';
    case 'canceled':
      return 'Avbrutt';
    case 'crashed':
      return 'Krasjet';
    case 'new':
      return 'Ny';
    default:
      return status;
  }
}