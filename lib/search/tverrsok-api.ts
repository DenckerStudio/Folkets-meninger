import type { MeiliCrossSearchKind } from '@/lib/meilisearch/types';
import { MEILI_CROSS_SEARCH_KINDS } from '@/lib/meilisearch/types';
import type { TverrsokKindFilterId } from '@/lib/search/tverrsok-kind-filter';

export const TVERRSOK_IP_LIMIT = 40;
export const TVERRSOK_IP_WINDOW_MS = 60_000;

export function tverrsokRateLimitKey(ip: string): string {
  const normalized = ip.trim() || 'unknown';
  return `tverrsok:ip:${normalized}`;
}

export function parseTverrsokKindFilter(raw: string | null | undefined): TverrsokKindFilterId {
  const value = (raw ?? '').trim();
  if (!value || value === 'all') return 'all';
  if ((MEILI_CROSS_SEARCH_KINDS as readonly string[]).includes(value)) {
    return value as MeiliCrossSearchKind;
  }
  return 'all';
}