import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type { SystemHealthUptimeKuma } from '@/lib/admin/system-health/types';

type HeartbeatPublicRow = {
  status?: number;
};

type StatusPageHeartbeatResponse = {
  heartbeatList?: Record<string, HeartbeatPublicRow[]>;
};

function readUptimeKumaAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.UPTIME_KUMA_ADMIN_URL);
}

function readStatusPageSlug(): string | null {
  const slug = process.env.UPTIME_KUMA_STATUS_PAGE_SLUG?.trim();
  return slug ? slug.toLowerCase() : null;
}

function readHeartbeatApiUrl(adminUrl: string, slug: string): string | null {
  try {
    const origin = new URL(adminUrl).origin;
    return `${origin}/api/status-page/heartbeat/${encodeURIComponent(slug)}`;
  } catch {
    return null;
  }
}

/** Siste element i heartbeat-listen er nyeste status (Uptime Kuma public API). */
export function latestMonitorStatusFromHeartbeats(
  beats: HeartbeatPublicRow[] | undefined,
): number | null {
  if (!Array.isArray(beats) || beats.length === 0) return null;
  const last = beats[beats.length - 1];
  return typeof last?.status === 'number' ? last.status : null;
}

export function countMonitorsFromHeartbeatPayload(
  payload: StatusPageHeartbeatResponse,
): { total: number; down: number } {
  const list = payload.heartbeatList;
  if (!list || typeof list !== 'object') {
    return { total: 0, down: 0 };
  }

  let total = 0;
  let down = 0;
  for (const beats of Object.values(list)) {
    const status = latestMonitorStatusFromHeartbeats(beats);
    if (status === null) continue;
    total += 1;
    if (status === 0) down += 1;
  }
  return { total, down };
}

export async function loadSystemHealthUptimeKuma(
  fetchImpl: FetchFn = fetch,
): Promise<SystemHealthUptimeKuma> {
  const adminUrl = readUptimeKumaAdminUrl();
  if (!adminUrl) {
    return { status: 'not_configured' };
  }

  const slug = readStatusPageSlug();
  if (!slug) {
    return {
      status: 'ready',
      adminUrl,
      statusPageLinked: false,
      monitorsTotal: null,
      monitorsDown: null,
      summary: 'Statusside er ikke koblet (mangler UPTIME_KUMA_STATUS_PAGE_SLUG).',
    };
  }

  const heartbeatUrl = readHeartbeatApiUrl(adminUrl, slug);
  if (!heartbeatUrl) {
    return { status: 'unavailable', adminUrl };
  }

  const result = await fetchJsonWithTimeout<StatusPageHeartbeatResponse>(
    heartbeatUrl,
    { method: 'GET', headers: { Accept: 'application/json' } },
    fetchImpl,
  );

  if (!result.ok) {
    return { status: 'unavailable', adminUrl };
  }

  const { total, down } = countMonitorsFromHeartbeatPayload(result.data);
  if (total === 0) {
    return {
      status: 'ready',
      adminUrl,
      statusPageLinked: true,
      monitorsTotal: 0,
      monitorsDown: 0,
      summary: 'Ingen overvåkede tjenester på statussiden.',
    };
  }

  return {
    status: 'ready',
    adminUrl,
    statusPageLinked: true,
    monitorsTotal: total,
    monitorsDown: down,
    summary: down === 0 ? 'Alle tjenester er oppe' : `${down} tjeneste${down === 1 ? '' : 'r'} nede`,
  };
}