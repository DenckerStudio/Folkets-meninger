import 'server-only';

import { getSearxngBaseUrl } from '@/lib/chat/searxng';
import { validatePublicAdminBrowserUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import {
  fetchJsonWithTimeout,
  responseBodyLooksLikeHtml,
  type FetchFn,
} from '@/lib/admin/system-health/fetch-json';
import { SYSTEM_HEALTH_FETCH_TIMEOUT_MS } from '@/lib/admin/system-health/types';
import { loadRecentCrawlErrors } from '@/lib/admin/datakilder-indeks/crawl-errors';
import type {
  ChangedetectionWatchRow,
  DatakilderIndeksIngestionPayload,
  IngestionServiceId,
  IngestionServiceRow,
  IngestionServiceStatus,
} from '@/lib/admin/datakilder-indeks/types';

const PROBE_TIMEOUT_MS = SYSTEM_HEALTH_FETCH_TIMEOUT_MS;

type ProbeResult = {
  status: IngestionServiceStatus;
  message: string | null;
  latencyMs: number | null;
};

function readInternalUrl(envKey: string): string | null {
  const raw = process.env[envKey]?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return raw.replace(/\/$/, '');
  } catch {
    return null;
  }
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

function publicAdminUrl(envKey: string): string | null {
  return validatePublicAdminBrowserUrl(process.env[envKey]);
}

async function probeHttpOk(
  url: string,
  fetchImpl: FetchFn,
  init?: RequestInit,
): Promise<ProbeResult & { httpStatus?: number }> {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json, text/plain, */*',
        ...(init?.headers ?? {}),
      },
    });
    const latencyMs = Date.now() - started;
    if (!response.ok) {
      return {
        status: response.status >= 500 ? 'down' : 'degraded',
        message: `Tjenesten svarte med status ${response.status}`,
        latencyMs,
        httpStatus: response.status,
      };
    }
    const contentType = response.headers.get('content-type');
    const body = await response.text();
    if (responseBodyLooksLikeHtml(contentType, body)) {
      return {
        status: 'degraded',
        message: 'Svarte med HTML (sjekk URL og tilgang)',
        latencyMs,
        httpStatus: response.status,
      };
    }
    return { status: 'healthy', message: null, latencyMs, httpStatus: response.status };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { status: 'down', message: 'Tidsavbrudd', latencyMs: null };
    }
    return { status: 'down', message: 'Kunne ikke nå tjenesten', latencyMs: null };
  } finally {
    clearTimeout(timeout);
  }
}

type ChangedetectionWatchApiRow = {
  uuid?: string;
  title?: string;
  url?: string;
  last_checked?: number;
  last_changed?: number;
};

function parseChangedetectionWatchResponse(data: unknown): ChangedetectionWatchApiRow[] {
  if (Array.isArray(data)) {
    return data.filter((row) => row && typeof row === 'object') as ChangedetectionWatchApiRow[];
  }
  if (data && typeof data === 'object') {
    return Object.values(data as Record<string, unknown>).filter(
      (row): row is ChangedetectionWatchApiRow => row !== null && typeof row === 'object',
    );
  }
  return [];
}

async function loadChangedetectionWatches(
  baseUrl: string,
  fetchImpl: FetchFn,
): Promise<ChangedetectionWatchRow[]> {
  const apiKey = process.env.CHANGEDETECTION_API_KEY?.trim();
  if (!apiKey) return [];

  const url = joinUrl(baseUrl, '/api/v1/watch');
  const result = await fetchJsonWithTimeout<unknown>(
    url,
    {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        Accept: 'application/json',
      },
    },
    fetchImpl,
    PROBE_TIMEOUT_MS,
  );

  if (!result.ok) {
    return [];
  }

  const rows = parseChangedetectionWatchResponse(result.data);
  return rows.slice(0, 12).map((row) => ({
    uuid: String(row.uuid ?? ''),
    title: String(row.title ?? row.url ?? 'Ukjent kilde'),
    url: String(row.url ?? ''),
    lastChecked:
      typeof row.last_checked === 'number' && row.last_checked > 0
        ? new Date(row.last_checked * 1000).toISOString()
        : null,
    lastChanged:
      typeof row.last_changed === 'number' && row.last_changed > 0
        ? new Date(row.last_changed * 1000).toISOString()
        : null,
  }));
}

async function probeDocling(
  baseUrl: string,
  fetchImpl: FetchFn,
): Promise<ProbeResult> {
  const configuredKey = process.env.DOCLING_SERVE_API_KEY?.trim();
  const healthUrl = joinUrl(baseUrl, '/health');

  if (!configuredKey) {
    const probe = await probeHttpOk(healthUrl, fetchImpl);
    if (probe.httpStatus === 401 || probe.httpStatus === 403) {
      return {
        status: 'degraded',
        message: 'API-nøkkel mangler (tjenesten svarer)',
        latencyMs: probe.latencyMs,
      };
    }
    if (probe.status === 'down') {
      const fallback = await probeHttpOk(baseUrl, fetchImpl);
      return {
        status: fallback.status,
        message: fallback.message,
        latencyMs: fallback.latencyMs,
      };
    }
    return {
      status: probe.status,
      message: probe.message,
      latencyMs: probe.latencyMs,
    };
  }

  const probe = await probeHttpOk(healthUrl, fetchImpl, {
    headers: { 'X-Api-Key': configuredKey },
  });
  if (probe.status === 'down') {
    const fallback = await probeHttpOk(baseUrl, fetchImpl, {
      headers: { 'X-Api-Key': configuredKey },
    });
    return {
      status: fallback.status,
      message: fallback.message,
      latencyMs: fallback.latencyMs,
    };
  }
  return {
    status: probe.status,
    message: probe.message,
    latencyMs: probe.latencyMs,
  };
}

async function probeChangedetection(
  baseUrl: string,
  fetchImpl: FetchFn,
): Promise<ProbeResult> {
  const apiKey = process.env.CHANGEDETECTION_API_KEY?.trim();
  const url = joinUrl(baseUrl, '/api/v1/systeminfo');

  if (!apiKey) {
    const probe = await probeHttpOk(url, fetchImpl);
    if (probe.httpStatus === 401 || probe.httpStatus === 403) {
      return {
        status: 'degraded',
        message: 'API-nøkkel mangler (tjenesten svarer)',
        latencyMs: probe.latencyMs,
      };
    }
    if (probe.status === 'healthy') {
      return {
        status: 'degraded',
        message: 'API-nøkkel mangler for endringsdeteksjon',
        latencyMs: probe.latencyMs,
      };
    }
    return {
      status: probe.status,
      message: probe.message,
      latencyMs: probe.latencyMs,
    };
  }

  const probe = await probeHttpOk(url, fetchImpl, {
    headers: { 'x-api-key': apiKey },
  });
  return {
    status: probe.status,
    message: probe.message,
    latencyMs: probe.latencyMs,
  };
}

async function probeService(
  id: IngestionServiceId,
  fetchImpl: FetchFn,
): Promise<IngestionServiceRow> {
  switch (id) {
    case 'searxng': {
      const baseUrl = getSearxngBaseUrl();
      if (!baseUrl) {
        return {
          id,
          label: 'SearXNG',
          status: 'not_configured',
          message: 'Søketjenesten er ikke konfigurert i admin.',
          latencyMs: null,
          adminUrl: publicAdminUrl('SEARXNG_ADMIN_URL'),
        };
      }
      const probe = await probeHttpOk(
        `${joinUrl(baseUrl, '/search')}?q=helse&format=json`,
        fetchImpl,
      );
      return {
        id,
        label: 'SearXNG',
        status: probe.status,
        message: probe.message,
        latencyMs: probe.latencyMs,
        adminUrl: publicAdminUrl('SEARXNG_ADMIN_URL'),
      };
    }
    case 'changedetection': {
      const baseUrl = readInternalUrl('CHANGEDETECTION_INTERNAL_URL');
      const adminUrl = publicAdminUrl('CHANGEDETECTION_ADMIN_URL');
      if (!baseUrl) {
        return {
          id,
          label: 'Endringsdeteksjon',
          status: 'not_configured',
          message: 'Endringsdeteksjon er ikke konfigurert i admin.',
          latencyMs: null,
          adminUrl,
        };
      }
      const probe = await probeChangedetection(baseUrl, fetchImpl);
      return {
        id,
        label: 'Endringsdeteksjon',
        status: probe.status,
        message: probe.message,
        latencyMs: probe.latencyMs,
        adminUrl,
      };
    }
    case 'crawl4ai': {
      const baseUrl = readInternalUrl('CRAWL4AI_INTERNAL_URL');
      const adminUrl = publicAdminUrl('CRAWL4AI_ADMIN_URL');
      if (!baseUrl) {
        return {
          id,
          label: 'Crawl4AI',
          status: 'not_configured',
          message: 'Crawl-tjenesten er ikke konfigurert i admin.',
          latencyMs: null,
          adminUrl,
        };
      }
      const healthUrl = joinUrl(baseUrl, '/health');
      const probe = await probeHttpOk(healthUrl, fetchImpl);
      const fallback =
        probe.status === 'down'
          ? await probeHttpOk(baseUrl, fetchImpl)
          : probe;
      return {
        id,
        label: 'Crawl4AI',
        status: fallback.status,
        message: fallback.message,
        latencyMs: fallback.latencyMs,
        adminUrl,
      };
    }
    case 'docling': {
      const baseUrl = readInternalUrl('DOCLING_INTERNAL_URL');
      const adminUrl = publicAdminUrl('DOCLING_ADMIN_URL');
      if (!baseUrl) {
        return {
          id,
          label: 'Docling',
          status: 'not_configured',
          message: 'Dokling-tjenesten er ikke konfigurert i admin.',
          latencyMs: null,
          adminUrl,
        };
      }
      const probe = await probeDocling(baseUrl, fetchImpl);
      return {
        id,
        label: 'Docling',
        status: probe.status,
        message: probe.message,
        latencyMs: probe.latencyMs,
        adminUrl,
      };
    }
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function buildWarnings(services: IngestionServiceRow[]): string[] {
  const warnings: string[] = [];
  for (const service of services) {
    if (service.status === 'down') {
      warnings.push(`${service.label} svarer ikke eller feiler.`);
    } else if (service.status === 'degraded') {
      warnings.push(`${service.label} har avvik: ${service.message ?? 'ukjent feil'}.`);
    }
  }
  return warnings;
}

export async function loadDatakilderIndeksIngestionHealth(
  fetchImpl: FetchFn = fetch,
): Promise<DatakilderIndeksIngestionPayload> {
  const serviceIds: IngestionServiceId[] = [
    'changedetection',
    'crawl4ai',
    'searxng',
    'docling',
  ];

  const [services, crawlSnapshot, changedetectionBase] = await Promise.all([
    Promise.all(serviceIds.map((id) => probeService(id, fetchImpl))),
    loadRecentCrawlErrors(),
    Promise.resolve(readInternalUrl('CHANGEDETECTION_INTERNAL_URL')),
  ]);

  let changedetectionWatches: ChangedetectionWatchRow[] = [];
  if (changedetectionBase && process.env.CHANGEDETECTION_API_KEY?.trim()) {
    try {
      changedetectionWatches = await loadChangedetectionWatches(changedetectionBase, fetchImpl);
    } catch {
      changedetectionWatches = [];
    }
  }

  const warnings = buildWarnings(services);
  const configured = services.some((row) => row.status !== 'not_configured');

  return {
    status: configured ? 'ready' : 'partial',
    services,
    changedetectionWatches,
    recentCrawlErrors: crawlSnapshot.rows,
    crawlErrorsStatus: crawlSnapshot.status,
    crawlErrorsMessage: crawlSnapshot.message,
    warnings,
  };
}