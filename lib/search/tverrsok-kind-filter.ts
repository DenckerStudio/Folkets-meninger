import type { MeiliCrossSearchKind, TverrsokPublicHit } from '@/lib/meilisearch/types';

export type TverrsokKindFilterId = 'all' | MeiliCrossSearchKind;

export type TverrsokKindFilterOption = {
  id: TverrsokKindFilterId;
  label: string;
};

export const TVERRSOK_KIND_FILTER_OPTIONS: TverrsokKindFilterOption[] = [
  { id: 'all', label: 'Alle' },
  { id: 'sak', label: 'Saker' },
  { id: 'horing', label: 'Høringer' },
  { id: 'party_promise', label: 'Partiløfter' },
  { id: 'blogg', label: 'Blogg' },
  { id: 'sporsmal', label: 'Spørsmål' },
  { id: 'politiker_media', label: 'I media' },
];

export function filterTverrsokHitsByKind(
  hits: TverrsokPublicHit[],
  filter: TverrsokKindFilterId,
): TverrsokPublicHit[] {
  if (filter === 'all') return hits;
  return hits.filter((hit) => hit.kind === filter);
}