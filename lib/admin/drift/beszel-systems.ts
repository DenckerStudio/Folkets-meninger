import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import type { DriftBeszelHostRow, DriftBeszelPayload } from '@/lib/admin/drift/types';
import type { FetchFn } from '@/lib/admin/system-health/fetch-json';

type PocketBaseAuthResponse = { token?: string };

type BeszelSystemRow = {
  id?: string;
  name?: string;
  status?: string;
  info?: {
    cpu?: number;
    /** Brukt RAM — Beszel bruker `mp` (not `mem`). */
    mp?: number;
    mem?: number;
    memTotal?: number;
    /** Diskprosent — Beszel bruker `dp`. */
    dp?: number;
    disk?: number;
  };
};

type PocketBaseListResponse<T> = { items?: T[] };

function readBeszelApiBaseUrl(): string | null {
  const fromEnv = process.env.BESZEL_API_URL?.trim();
  const validated = validateAdminToolUrl(fromEnv);
  if (validated) return validated.replace(/\/+$/, '');
  return validateAdminToolUrl(process.env.BESZEL_ADMIN_URL)?.replace(/\/+$/, '') ?? null;
}

export function readBeszelAdminUrl(): string | null {
  return validateAdminToolUrl(process.env.BESZEL_ADMIN_URL);
}

async function beszelAuthToken(baseUrl: string, fetchImpl: FetchFn): Promise<string | null> {
  const email = process.env.BESZEL_API_EMAIL?.trim();
  const password = process.env.BESZEL_API_PASSWORD?.trim();
  if (!email || !password) return null;

  const url = `${baseUrl}/api/collections/users/auth-with-password`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identity: email, password }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = (await response.json()) as PocketBaseAuthResponse;
    return data.token?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function bytesToGiB(value: number): number {
  return Math.round((value / 1024 / 1024 / 1024) * 10) / 10;
}

function mapHost(row: BeszelSystemRow): DriftBeszelHostRow | null {
  const id = row.id?.trim();
  if (!id) return null;
  const info = row.info;
  const ramUsedPercent = typeof info?.mp === 'number' ? Math.round(info.mp) : null;
  const memUsedBytes = info?.mem;
  const memTotalBytes = info?.memTotal;
  const ramTotalGiB =
    typeof memTotalBytes === 'number' && memTotalBytes > 0 ? bytesToGiB(memTotalBytes) : null;
  const ramUsedGiB =
    typeof memUsedBytes === 'number' && memUsedBytes > 0 ? bytesToGiB(memUsedBytes) : null;
  const diskUsed =
    typeof info?.dp === 'number' ? info.dp : typeof info?.disk === 'number' ? info.disk : null;

  return {
    id,
    name: row.name?.trim() || id,
    status: row.status?.trim() || 'unknown',
    cpuPercent: typeof info?.cpu === 'number' ? Math.round(info.cpu) : null,
    ramUsedPercent,
    ramUsedGiB,
    ramTotalGiB,
    diskUsedPercent: diskUsed != null ? Math.round(diskUsed) : null,
  };
}

export async function loadDriftBeszelPayload(
  fetchImpl: FetchFn = fetch,
): Promise<DriftBeszelPayload> {
  const adminUrl = readBeszelAdminUrl();
  const apiBase = readBeszelApiBaseUrl();
  if (!adminUrl && !apiBase) {
    return { status: 'not_configured', message: 'Beszel er ikke konfigurert (mangler BESZEL_ADMIN_URL).' };
  }

  const effectiveBase = apiBase ?? adminUrl;
  if (!effectiveBase) {
    return { status: 'not_configured', message: 'Beszel er ikke konfigurert.' };
  }

  const token = await beszelAuthToken(effectiveBase, fetchImpl);
  if (!token) {
    return {
      status: 'not_configured',
      message:
        'Beszel API mangler BESZEL_API_EMAIL og BESZEL_API_PASSWORD for native visning. Åpne Beszel i ny fane via lenken.',
    };
  }

  const url = `${effectiveBase}/api/collections/systems/records?page=1&perPage=20`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: token },
      signal: controller.signal,
    });
  } catch {
    return { status: 'unavailable', message: 'Kunne ikke nå Beszel.' };
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    return { status: 'unavailable', message: 'Beszel avviste forespørselen.' };
  }

  const data = (await response.json()) as PocketBaseListResponse<BeszelSystemRow>;
  const hosts = (data.items ?? [])
    .map(mapHost)
    .filter((row): row is DriftBeszelHostRow => row !== null);

  return {
    status: 'ready',
    adminUrl: adminUrl ?? effectiveBase,
    hosts,
  };
}