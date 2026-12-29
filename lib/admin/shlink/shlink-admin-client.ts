import 'server-only';

import { getShlinkServerConfig } from '@/lib/admin/shlink/server-config';

export type ShlinkShortUrlRow = {
  shortCode: string;
  shortUrl: string;
  longUrl: string;
  dateCreated: string | null;
  tags: string[];
  visitCount: number;
};

export type ShlinkListResult =
  | { ok: true; configured: false; baseUrl: string; shortUrls: [] }
  | {
      ok: true;
      configured: true;
      baseUrl: string;
      shortUrls: ShlinkShortUrlRow[];
    }
  | { ok: false; configured: true; baseUrl: string; error: string };

export type ShlinkCreateInput = {
  longUrl: string;
  customSlug?: string;
  tags?: string[];
};

export type ShlinkCreateResult =
  | { ok: true; shortUrl: ShlinkShortUrlRow }
  | { ok: false; error: string; status: number };

type RawShortUrl = {
  shortCode?: unknown;
  shortUrl?: unknown;
  longUrl?: unknown;
  dateCreated?: unknown;
  tags?: unknown;
  visitsSummary?: unknown;
};

function parseVisitCount(row: RawShortUrl): number {
  const summary = row.visitsSummary;
  if (summary && typeof summary === 'object') {
    const total = (summary as { total?: unknown }).total;
    if (typeof total === 'number' && Number.isFinite(total)) return total;
  }
  return 0;
}

function mapShortUrl(row: RawShortUrl, baseUrl: string): ShlinkShortUrlRow | null {
  const shortCode = typeof row.shortCode === 'string' ? row.shortCode : '';
  const longUrl = typeof row.longUrl === 'string' ? row.longUrl : '';
  if (!shortCode || !longUrl) return null;
  const shortUrl =
    typeof row.shortUrl === 'string' && row.shortUrl.trim()
      ? row.shortUrl
      : `${baseUrl}/${shortCode}`;
  const tags = Array.isArray(row.tags)
    ? row.tags.filter((tag): tag is string => typeof tag === 'string')
    : [];
  const dateCreated =
    typeof row.dateCreated === 'string' ? row.dateCreated : null;
  return {
    shortCode,
    shortUrl,
    longUrl,
    dateCreated,
    tags,
    visitCount: parseVisitCount(row),
  };
}

async function shlinkFetch(
  path: string,
  apiKey: string,
  baseUrl: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`;
  const headers = new Headers(init?.headers);
  headers.set('X-Api-Key', apiKey);
  headers.set('Accept', 'application/json');
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, {
    ...init,
    headers,
    cache: 'no-store',
  });
}

export async function loadShlinkShortUrls(): Promise<ShlinkListResult> {
  const config = getShlinkServerConfig();
  if (!config.configured || !config.apiKey) {
    return {
      ok: true,
      configured: false,
      baseUrl: config.baseUrl,
      shortUrls: [],
    };
  }

  const res = await shlinkFetch(
    '/rest/v3/short-urls?itemsPerPage=100&orderBy=dateCreated-DESC',
    config.apiKey,
    config.baseUrl,
  );

  if (!res.ok) {
    return {
      ok: false,
      configured: true,
      baseUrl: config.baseUrl,
      error: `Shlink svarte med HTTP ${res.status}`,
    };
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    return {
      ok: false,
      configured: true,
      baseUrl: config.baseUrl,
      error: 'Ugyldig svar fra Shlink',
    };
  }

  const data =
    json && typeof json === 'object' && Array.isArray((json as { data?: unknown }).data)
      ? ((json as { data: RawShortUrl[] }).data ?? [])
      : [];

  const shortUrls = data
    .map((row) => mapShortUrl(row, config.baseUrl))
    .filter((row): row is ShlinkShortUrlRow => row !== null);

  return {
    ok: true,
    configured: true,
    baseUrl: config.baseUrl,
    shortUrls,
  };
}

export async function createShlinkShortUrl(
  input: ShlinkCreateInput,
): Promise<ShlinkCreateResult> {
  const config = getShlinkServerConfig();
  if (!config.configured || !config.apiKey) {
    return { ok: false, error: 'Shlink er ikke konfigurert', status: 503 };
  }

  const longUrl = input.longUrl.trim();
  if (!longUrl) {
    return { ok: false, error: 'Mål-URL må fylles ut', status: 400 };
  }

  const body: Record<string, unknown> = { longUrl, findIfExists: true };
  const customSlug = input.customSlug?.trim();
  if (customSlug) body.customSlug = customSlug;
  const tags = input.tags?.map((tag) => tag.trim().toLowerCase()).filter(Boolean);
  if (tags && tags.length > 0) body.tags = tags;

  const res = await shlinkFetch('/rest/v3/short-urls', config.apiKey, config.baseUrl, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let message = `Kunne ikke opprette kortlenke (HTTP ${res.status})`;
    try {
      const err: unknown = await res.json();
      if (err && typeof err === 'object') {
        const detail = (err as { detail?: unknown }).detail;
        if (typeof detail === 'string' && detail.trim()) message = detail.trim();
      }
    } catch {
      // ignore
    }
    return { ok: false, error: message, status: res.status >= 500 ? 502 : 400 };
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    return { ok: false, error: 'Ugyldig svar fra Shlink', status: 502 };
  }

  const mapped = mapShortUrl(json as RawShortUrl, config.baseUrl);
  if (!mapped) {
    return { ok: false, error: 'Shlink returnerte uventet data', status: 502 };
  }

  return { ok: true, shortUrl: mapped };
}