import { adminHubRoutes } from '@/lib/admin/hub-routes';

export const PUBLISHING_STUDIO_TABS = [
  'godkjenning',
  'blogg',
  'some',
  'nyhetsbrev',
  'ukens-nyhetsbrev',
  'ord-vs-handling',
  'om-folkets-meninger',
] as const;

export type PublishingStudioTab = (typeof PUBLISHING_STUDIO_TABS)[number];

export function parsePublishingStudioTab(
  value: string | string[] | undefined,
): PublishingStudioTab {
  const raw = Array.isArray(value) ? value[0] : value;
  switch (raw) {
    case 'godkjenning':
    case 'some':
    case 'nyhetsbrev':
    case 'ukens-nyhetsbrev':
    case 'ord-vs-handling':
    case 'om-folkets-meninger':
    case 'blogg':
      return raw;
    default:
      return 'some';
  }
}

export function publiseringsstudioHref(tab?: PublishingStudioTab): string {
  const base = adminHubRoutes.innhold.publiseringsstudio;
  if (!tab || tab === 'some') return base;
  return `${base}?fane=${encodeURIComponent(tab)}`;
}

/**
 * Godkjenning bruker samme kø og API-er i studioet. Behold kjente
 * dyplenker fra den gamle ruten, men la aldri fane= overstyre målet.
 */
export function publiseringsstudioApprovalHref(
  search: Record<string, string | string[] | undefined> = {},
): string {
  const params = new URLSearchParams({ fane: 'godkjenning' });
  for (const key of ['type', 'item', 'pollId', 'id', 'view'] as const) {
    const raw = search[key];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) params.set(key, value);
  }
  return `${adminHubRoutes.innhold.publiseringsstudio}?${params.toString()}`;
}

export function publiseringsstudioWeeklyDraftHref(draftId: string): string {
  return `${publiseringsstudioHref('ukens-nyhetsbrev')}&ukentlig=${encodeURIComponent(draftId)}`;
}

export function publiseringsstudioSomeDraftHref(draftId: string): string {
  const base = adminHubRoutes.innhold.publiseringsstudio;
  return `${base}?fane=some&utkast=${encodeURIComponent(draftId.trim())}`;
}

export function publiseringsstudioNewsletterDraftHref(draftId: string): string {
  const base = adminHubRoutes.innhold.publiseringsstudio;
  return `${base}?fane=nyhetsbrev&utkast=${encodeURIComponent(draftId.trim())}`;
}

export const PUBLISHING_STUDIO_TAB_LABELS: Record<PublishingStudioTab, string> = {
  godkjenning: 'Godkjenning',
  blogg: 'Bloggutkast',
  some: 'SoMe',
  nyhetsbrev: 'Nyhetsbrev',
  'ukens-nyhetsbrev': 'Ukens nyhetsbrev',
  'ord-vs-handling': 'Ord vs. handling',
  'om-folkets-meninger': 'Om Folkets Meninger',
};