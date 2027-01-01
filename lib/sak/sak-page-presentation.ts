import type { StortingetSakDetail } from '@/lib/stortinget';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';
import { truncateDescription } from '@/lib/seo/metadata';

/** Stortinget's same-ID JSON/XML response pairs establish 1=budsjett,
 * 2=alminneligsak and 3=lovsak. Other numeric values are not verified.
 * https://data.stortinget.no/dokumentasjon-og-hjelp/sak/ */
export function getSakPageTypeLabel(value: unknown): string | null {
  switch (value) {
    case 1: return 'Budsjettsak';
    case 2: return 'Alminnelig sak';
    case 3: return 'Lovsak';
    default: return null;
  }
}

export function sakShareDescription(
  sak: { summary?: string | null },
  detail: StortingetSakDetail,
  title: string,
): string {
  const source = stripFixedSummaryOpening(
    (
      sak.summary ||
      detail.innstillingstekst ||
      detail.kortvedtak ||
      detail.vedtakstekst ||
      detail.tittel ||
      ''
    ).trim(),
  );
  return source
    ? truncateDescription(source)
    : `Les om saken «${truncateDescription(title, 90)}» på Folkets Meninger.`;
}