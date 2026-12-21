import { formatDate } from '@/lib/format/date';

/** Kilde-lenketekst for NRK Debatten på norsk. */
export function formatNrkDebattenSourceLabel(airDate: string): string {
  const formatted = formatDate(`${airDate}T12:00:00Z`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return formatted ? `Kilde: NRK Debatten (${formatted})` : 'Kilde: NRK Debatten';
}