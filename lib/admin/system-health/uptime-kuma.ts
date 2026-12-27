import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import {
  responseBodyLooksLikeHtml,
  type FetchFn,
  type FetchJsonResult,
} from '@/lib/admin/system-health/fetch-json';
import {
  SYSTEM_HEALTH_FETCH_TIMEOUT_MS,
  type SystemHealthUptimeKuma,
} from '@/lib/admin/system-health/types';

type HeartbeatPublicRow = {
  status?: number;
};

type StatusPageHeartbeatResponse = {
  heartbeatList?: Record<string, HeartbeatPublicRow[]>;
};

function readUptimeKumaAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.UPTIME_KUMA_ADMIN_URL);
}

/** Base-URL for server-side API-kall (unngår Cloudflare Access på admin-URL). */
export function readUptimeKumaFetchBaseUrl(): string | null {
  const internal = validateAdminToolUrl(process.env.UPTIME_KUMA_INTERNAL_URL);
  if (internal) return internal;
  return readUptimeKumaAdminUrl();
}

function readStatusPageSlug(): string | null {
  const slug = process.env.UPTIME_KUMA_STATUS_PAGE_SLUG?.trim();
  return slug ? slug.toLowerCase() : null;
}

export function buildUptimeKumaHeartbeatUrl(fetchBaseUrl: string, slug: string): string | null {
  try {
    const origin = new URL(fetchBaseUrl).origin;
    return `${origin}/api/status-page/heartbeat/${encodeURIComponent(slug)}`;
  } catch {
    return null;
  }
}

async function fetchHeartbeatJson(
  url: string,
  fetchImpl: FetchFn,
  timeoutMs: number = SYSTEM_HEALTH_FETCH_TIMEOUT_MS,
): Promise<FetchJsonResult<StatusPageHeartbeatResponse>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, reason: 'http', status: response.status };
    }
    const text = await response.text();
    if (responseBodyLooksLikeHtml(response.headers.get('content-type'), text)) {
      return { ok: false, reason: 'invalid_response' };
    }
    try {
      const data = JSON.parse(text) as StatusPageHeartbeatResponse;
      return { ok: true, data, status: response.status };
    } catch {
      return { ok: false, reason: 'invalid_response' };
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, reason: 'timeout' };
    }
    return { ok: false, reason: 'network' };
  } finally {
    clearTimeout(timeout);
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

  const fetchBaseUrl = readUptimeKumaFetchBaseUrl();
  if (!fetchBaseUrl) {
    return { status: 'unavailable', adminUrl };
  }

  const heartbeatUrl = buildUptimeKumaHeartbeatUrl(fetchBaseUrl, slug);
  if (!heartbeatUrl) {
    return { status: 'unavailable', adminUrl };
  }

  const result = await fetchHeartbeatJson(heartbeatUrl, fetchImpl);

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