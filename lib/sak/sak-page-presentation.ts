import type { StortingetSakDetail } from '@/lib/stortinget';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';
import { truncateDescription } from '@/lib/seo/metadata';

export const SAK_PAGE_TYPE_LABELS: Record<number, string> = {
  0: 'Alminnelig sak',
  1: 'Lovsak',
  2: 'Stortingssak',
  3: 'Budsjett',
  4: 'Interpellasjon',
  5: 'Spørsmål',
};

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