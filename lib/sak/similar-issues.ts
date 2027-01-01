import { unstable_cache } from 'next/cache';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import type { SimilarSakFacets } from '@/lib/sak/similar-issues-labels';
import { loadSimilarSakerWithStatus, type SimilarSakerLoadResult } from '@/lib/sak/similar-issues-load';
import { loadWithOkOnlyCache } from '@/lib/sak/similar-issues-cache';

export type SimilarSakListItem = {
  id: string;
  title: string;
  sesjon: string | null;
  status: SakTreatmentStatus;
  /** «Vedtatt» / «Ikke vedtatt» når Stortingets tekst sier det, ellers «Ferdigbehandlet» / «Under behandling». */
  statusLabel: string;
  facets?: SimilarSakFacets;
  /** Actual shared official topic or substantive matching title terms. */
  topicEvidence?: string[];
};

function shouldShowSimilarSakerSection(items: SimilarSakListItem[] | null | undefined): boolean {
  return Array.isArray(items) && items.length > 0;
}

export { shouldShowSimilarSakerSection };

async function fetchSimilarSakerUncached(issueId: string): Promise<SimilarSakListItem[]> {
  const result = await loadSimilarSakerWithStatus(issueId);
  return result.status === 'ok' ? result.items : [];
}

export function fetchSimilarSaker(issueId: string): Promise<SimilarSakListItem[]> {
  const id = issueId.trim();
  if (!id) return Promise.resolve([]);

  return unstable_cache(
    () => fetchSimilarSakerUncached(id),
    ['similar-stortinget-issues-relevance-v1', id],
    { revalidate: 3600 },
  )();
}

export function fetchSimilarSakerWithStatus(issueId: string): Promise<SimilarSakerLoadResult> {
  const id = issueId.trim();
  if (!id) return Promise.resolve({ status: 'ok', items: [] });

  return loadWithOkOnlyCache(
    () => loadSimilarSakerWithStatus(id),
    (fn) => unstable_cache(fn, ['similar-stortinget-issues-status-relevance-v1', id], { revalidate: 3600 }),
  );
}