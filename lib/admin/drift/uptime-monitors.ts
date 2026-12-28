import type { FetchFn } from '@/lib/admin/system-health/fetch-json';
import {
  buildUptimeKumaHeartbeatUrl,
  latestMonitorStatusFromHeartbeats,
  readUptimeKumaFetchBaseUrl,
} from '@/lib/admin/system-health/uptime-kuma';
import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, responseBodyLooksLikeHtml } from '@/lib/admin/system-health/fetch-json';
import { SYSTEM_HEALTH_FETCH_TIMEOUT_MS } from '@/lib/admin/system-health/types';
import type { DriftUptimeMonitorRow, DriftUptimePayload } from '@/lib/admin/drift/types';

type StatusPageMonitor = {
  id?: number | string;
  name?: string;
};

type StatusPagePublicGroup = {
  monitorList?: StatusPageMonitor[];
};

type StatusPageConfigResponse = {
  publicGroupList?: StatusPagePublicGroup[];
};

type HeartbeatPublicRow = {
  status?: number;
  ping?: number | null;
};

type HeartbeatResponse = {
  heartbeatList?: Record<string, HeartbeatPublicRow[]>;
};

function readUptimeKumaAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.UPTIME_KUMA_ADMIN_URL);
}

function readStatusPageSlug(): string | null {
  const slug = process.env.UPTIME_KUMA_STATUS_PAGE_SLUG?.trim();
  return slug ? slug.toLowerCase() : null;
}

function mapMonitorStatus(code: number | null): DriftUptimeMonitorRow['status'] {
  switch (code) {
    case 1:
      return 'up';
    case 0:
      return 'down';
    case 2:
      return 'pending';
    case 3:
      return 'maintenance';
    default:
      return 'unknown';
  }
}

function buildStatusPageConfigUrl(fetchBaseUrl: string, slug: string): string {
  const origin = new URL(fetchBaseUrl).origin;
  return `${origin}/api/status-page/${encodeURIComponent(slug)}`;
}

function buildMonitorHistoryHref(adminUrl: string, monitorId: string): string | null {
  try {
    const url = new URL(adminUrl);
    url.pathname = `${url.pathname.replace(/\/$/, '')}/dashboard/${encodeURIComponent(monitorId)}`;
    return url.href;
  } catch {
    return null;
  }
}

export async function loadDriftUptimeMonitors(
  fetchImpl: FetchFn = fetch,
): Promise<DriftUptimePayload> {
  const adminUrl = readUptimeKumaAdminUrl();
  if (!adminUrl) {
    return { status: 'not_configured' };
  }

  const slug = readStatusPageSlug();
  const fetchBaseUrl = readUptimeKumaFetchBaseUrl();
  if (!slug || !fetchBaseUrl) {
    return {
      status: 'ready',
      adminUrl,
      statusPageLinked: false,
      monitors: [],
    };
  }

  const configUrl = buildStatusPageConfigUrl(fetchBaseUrl, slug);
  const heartbeatUrl = buildUptimeKumaHeartbeatUrl(fetchBaseUrl, slug);
  if (!heartbeatUrl) {
    return { status: 'unavailable', message: 'Ugyldig Uptime Kuma-adresse.' };
  }

  const [configResult, heartbeatResult] = await Promise.all([
    fetchJsonWithTimeout<StatusPageConfigResponse>(
      configUrl,
      { method: 'GET', headers: { Accept: 'application/json' } },
      fetchImpl,
    ),
    fetchJsonWithTimeout<HeartbeatResponse>(
      heartbeatUrl,
      { method: 'GET', headers: { Accept: 'application/json' } },
      fetchImpl,
      SYSTEM_HEALTH_FETCH_TIMEOUT_MS,
    ),
  ]);

  if (!heartbeatResult.ok) {
    return { status: 'unavailable', message: 'Kunne ikke hente heartbeat fra Uptime Kuma.' };
  }

  const heartbeatList = heartbeatResult.data.heartbeatList ?? {};
  const monitors: DriftUptimeMonitorRow[] = [];

  const configMonitors: StatusPageMonitor[] = [];
  if (configResult.ok) {
    for (const group of configResult.data.publicGroupList ?? []) {
      for (const monitor of group.monitorList ?? []) {
        configMonitors.push(monitor);
      }
    }
  }

  if (configMonitors.length > 0) {
    for (const monitor of configMonitors) {
      const id = monitor.id != null ? String(monitor.id) : '';
      if (!id) continue;
      const beats = heartbeatList[id];
      const latest = Array.isArray(beats) && beats.length > 0 ? beats[beats.length - 1] : undefined;
      const statusCode = latestMonitorStatusFromHeartbeats(beats);
      monitors.push({
        id,
        name: monitor.name?.trim() || `Tjeneste ${id}`,
        status: mapMonitorStatus(statusCode),
        pingMs: typeof latest?.ping === 'number' && Number.isFinite(latest.ping) ? latest.ping : null,
        historyHref: buildMonitorHistoryHref(adminUrl, id),
      });
    }
  } else {
    for (const [id, beats] of Object.entries(heartbeatList)) {
      const latest = Array.isArray(beats) && beats.length > 0 ? beats[beats.length - 1] : undefined;
      const statusCode = latestMonitorStatusFromHeartbeats(beats);
      monitors.push({
        id,
        name: `Monitor ${id}`,
        status: mapMonitorStatus(statusCode),
        pingMs: typeof latest?.ping === 'number' && Number.isFinite(latest.ping) ? latest.ping : null,
        historyHref: buildMonitorHistoryHref(adminUrl, id),
      });
    }
  }

  monitors.sort((a, b) => a.name.localeCompare(b.name, 'nb'));

  return {
    status: 'ready',
    adminUrl,
    statusPageLinked: true,
    monitors,
  };
}

export function driftUptimeResponseLooksLikeHtml(
  contentType: string | null,
  body: string,
): boolean {
  return responseBodyLooksLikeHtml(contentType, body);
}