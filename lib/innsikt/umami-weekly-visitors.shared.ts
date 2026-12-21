import {
  getUmamiAuthToken,
  readUmamiAdminClientConfigFromEnv,
  type UmamiFetchFn,
  type UmamiTimeSeriesPoint,
} from '@/lib/admin/analytics/umami-admin-client.shared';

export type UmamiWeeklyVisitorsResult =
  | { status: 'unavailable' }
  | { status: 'ready'; weeks: UmamiTimeSeriesPoint[] };

type UmamiPageviewsResponse = {
  sessions?: Array<{ x?: string; y?: number }>;
};

export async function fetchUmamiWeeklyVisitorsUncached(
  fetchImpl: UmamiFetchFn = fetch,
): Promise<UmamiWeeklyVisitorsResult> {
  const config = readUmamiAdminClientConfigFromEnv();
  if (!config) {
    return { status: 'unavailable' };
  }

  try {
    const token = await getUmamiAuthToken(config, fetchImpl);
    const endAt = Date.now();
    const startAt = endAt - 12 * 7 * 24 * 60 * 60 * 1000;
    const websiteBase = `/api/websites/${encodeURIComponent(config.websiteId)}`;
    const query = new URLSearchParams({
      startAt: String(startAt),
      endAt: String(endAt),
      unit: 'week',
    });
    const res = await fetchImpl(`${config.baseUrl}${websiteBase}/pageviews?${query.toString()}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      return { status: 'unavailable' };
    }
    const body = (await res.json()) as UmamiPageviewsResponse;
    const rows = Array.isArray(body.sessions) ? body.sessions : [];
    const weeks: UmamiTimeSeriesPoint[] = rows
      .map((row) => {
        const key = typeof row.x === 'string' ? row.x : '';
        const value = typeof row.y === 'number' && Number.isFinite(row.y) ? row.y : 0;
        if (!key) return null;
        return {
          key,
          label: key,
          value,
        };
      })
      .filter((x): x is UmamiTimeSeriesPoint => x != null);

    return { status: 'ready', weeks };
  } catch {
    return { status: 'unavailable' };
  }
}