import type { RybbitTopPageRow } from '@/lib/admin/analytics/rybbit-admin-client.shared';

export type TrafficRankedEntity = {
  id: string;
  path: string;
  pageviews: number;
};

const POLITICIAN_PATH = /^\/dashboard\/politikere\/([^/]+)$/i;
const SAK_PATH = /^\/dashboard\/sak\/([^/]+)$/i;

export function parsePoliticianIdFromDashboardPath(path: string): string | null {
  const normalized = path.trim();
  const match = POLITICIAN_PATH.exec(normalized);
  return match?.[1]?.trim() ?? null;
}

export function parseSakIdFromDashboardPath(path: string): string | null {
  const normalized = path.trim();
  const match = SAK_PATH.exec(normalized);
  return match?.[1]?.trim() ?? null;
}

export function aggregateTopEntitiesFromRybbitPages(
  rows: RybbitTopPageRow[],
): { politicians: TrafficRankedEntity[]; saker: TrafficRankedEntity[] } {
  const byPolitician = new Map<string, TrafficRankedEntity>();
  const bySak = new Map<string, TrafficRankedEntity>();

  for (const row of rows) {
    const path = row.path.trim();
    if (!path || row.pageviews <= 0) continue;

    const politicianId = parsePoliticianIdFromDashboardPath(path);
    if (politicianId) {
      const current = byPolitician.get(politicianId);
      if (!current || row.pageviews > current.pageviews) {
        byPolitician.set(politicianId, { id: politicianId, path, pageviews: row.pageviews });
      }
      continue;
    }

    const sakId = parseSakIdFromDashboardPath(path);
    if (sakId) {
      const current = bySak.get(sakId);
      if (!current || row.pageviews > current.pageviews) {
        bySak.set(sakId, { id: sakId, path, pageviews: row.pageviews });
      }
    }
  }

  const sortDesc = (a: TrafficRankedEntity, b: TrafficRankedEntity) =>
    b.pageviews - a.pageviews || a.id.localeCompare(b.id);

  return {
    politicians: [...byPolitician.values()].sort(sortDesc),
    saker: [...bySak.values()].sort(sortDesc),
  };
}

export type PoliticianTrafficLabelMode = 'besokt' | 'sokt';

export function politicianTrafficSectionTitle(mode: PoliticianTrafficLabelMode): string {
  return mode === 'sokt'
    ? 'Ukens mest søkte politikere – og hvorfor'
    : 'Ukens mest besøkte politikere – og hvorfor';
}

export function resolvePoliticianTrafficLabelMode(args: {
  searchLogDataAvailable: boolean;
  leadingFromSearchLogs: boolean;
}): PoliticianTrafficLabelMode {
  if (args.searchLogDataAvailable && args.leadingFromSearchLogs) {
    return 'sokt';
  }
  return 'besokt';
}