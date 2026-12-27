import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import { fetchJsonWithTimeout, type FetchFn } from '@/lib/admin/system-health/fetch-json';
import type { SystemHealthUptimeKuma } from '@/lib/admin/system-health/types';

type StatusPageMonitor = {
  id?: number;
  name?: string;
  type?: string;
};

type StatusPagePublicGroup = {
  monitorList?: StatusPageMonitor[];
};

type StatusPageResponse = {
  publicGroupList?: StatusPagePublicGroup[];
  heartbeatList?: Record<string, number>;
};

function readUptimeKumaAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.UPTIME_KUMA_ADMIN_URL);
}

function readStatusPageApiUrl(adminUrl: string): string | null {
  const slug = process.env.UPTIME_KUMA_STATUS_PAGE_SLUG?.trim();
  if (!slug) return null;
  try {
    const origin = new URL(adminUrl).origin;
    return `${origin}/api/status-page/${encodeURIComponent(slug)}`;
  } catch {
    return null;
  }
}

function countMonitors(payload: StatusPageResponse): { total: number; down: number } {
  const beats = payload.heartbeatList;
  if (beats && typeof beats === 'object') {
    const values = Object.values(beats);
    let down = 0;
    for (const status of values) {
      if (status !== 1) down += 1;
    }
    return { total: values.length, down };
  }

  let total = 0;
  for (const group of payload.publicGroupList ?? []) {
    total += group.monitorList?.length ?? 0;
  }
  return { total, down: 0 };
}

export async function loadSystemHealthUptimeKuma(
  fetchImpl: FetchFn = fetch,
): Promise<SystemHealthUptimeKuma> {
  const adminUrl = readUptimeKumaAdminUrl();
  if (!adminUrl) {
    return { status: 'not_configured' };
  }

  const statusApiUrl = readStatusPageApiUrl(adminUrl);
  if (!statusApiUrl) {
    return {
      status: 'ready',
      adminUrl,
      monitorsTotal: null,
      monitorsDown: null,
      summary: 'Statusside er ikke koblet (mangler UPTIME_KUMA_STATUS_PAGE_SLUG).',
    };
  }

  const result = await fetchJsonWithTimeout<StatusPageResponse>(
    statusApiUrl,
    { method: 'GET', headers: { Accept: 'application/json' } },
    fetchImpl,
  );

  if (!result.ok) {
    return { status: 'unavailable', adminUrl };
  }

  const { total, down } = countMonitors(result.data);
  if (total === 0) {
    return {
      status: 'ready',
      adminUrl,
      monitorsTotal: 0,
      monitorsDown: 0,
      summary: 'Ingen overvåkede tjenester på statussiden.',
    };
  }

  return {
    status: 'ready',
    adminUrl,
    monitorsTotal: total,
    monitorsDown: down,
    summary: down === 0 ? 'Alle tjenester er oppe' : `${down} tjeneste${down === 1 ? '' : 'r'} nede`,
  };
}