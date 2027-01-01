import 'server-only';

import { dedupeSimilarSaker } from '@/lib/sak/similar-issues-dedupe';
import { fetchSimilarSaker } from '@/lib/sak/similar-issues';
import { getHoringSubtitle, getHoringTitle, type StortingetHoring } from '@/lib/stortinget-horinger';
import { routes } from '@/lib/routes';

const DISCOVERY_TIMEOUT_MS = 2500;
const MAX_ITEMS = 5;

export type SakRelatedDiscoveryItem =
  | { kind: 'sak'; id: string; title: string; href: string; topicEvidence: string[] }
  | { kind: 'horing'; id: string; title: string; subtitle: string | null; href: string };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), ms);
    }),
  ]);
}

function horingRows(linked: StortingetHoring[]): SakRelatedDiscoveryItem[] {
  return linked.slice(0, MAX_ITEMS).map((hearing) => ({
    kind: 'horing' as const,
    id: String(hearing.id),
    title: getHoringTitle(hearing),
    subtitle: getHoringSubtitle(hearing),
    href: routes.horing(String(hearing.id)),
  }));
}

export async function loadSakRelatedDiscovery(input: {
  sakId: string;
  linkedHearings: StortingetHoring[];
  excludeIssueIds?: readonly string[];
}): Promise<SakRelatedDiscoveryItem[]> {
  const { sakId, linkedHearings, excludeIssueIds = [] } = input;
  const items: SakRelatedDiscoveryItem[] = [];

  for (const hearing of linkedHearings) {
    if (items.length >= MAX_ITEMS) break;
    items.push({
      kind: 'horing',
      id: String(hearing.id),
      title: getHoringTitle(hearing),
      subtitle: getHoringSubtitle(hearing),
      href: routes.horing(String(hearing.id)),
    });
  }

  const remaining = MAX_ITEMS - items.length;
  if (remaining <= 0) {
    return items;
  }

  const similar = await withTimeout(fetchSimilarSaker(sakId), DISCOVERY_TIMEOUT_MS);
  if (!similar) {
    return items.length > 0 ? items : [];
  }

  const deduped = dedupeSimilarSaker(similar, sakId, excludeIssueIds)
    .filter(row => row.topicEvidence?.length).slice(0, remaining);
  for (const row of deduped) {
    items.push({
      kind: 'sak',
      id: row.id,
      title: row.title,
      href: routes.sak(row.id),
      topicEvidence: row.topicEvidence ?? [],
    });
  }

  if (items.length === 0 && linkedHearings.length > 0) {
    return horingRows(linkedHearings);
  }

  return items;
}