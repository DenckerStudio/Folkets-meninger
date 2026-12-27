import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import type { DriftBeszelHostRow, DriftBeszelPayload, DriftGpuSnapshot } from '@/lib/admin/drift/types';
import type { FetchFn } from '@/lib/admin/system-health/fetch-json';
import { loadDriftGpuSnapshots } from '@/lib/admin/drift/gpu-exporter';

type PocketBaseAuthResponse = { token?: string };

type BeszelSystemRow = {
  id?: string;
  name?: string;
  status?: string;
  info?: {
    cpu?: number;
    mem?: number;
    memTotal?: number;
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

function mapHost(row: BeszelSystemRow): DriftBeszelHostRow | null {
  const id = row.id?.trim();
  if (!id) return null;
  const info = row.info;
  const ramTotalGiB =
    typeof info?.memTotal === 'number' && info.memTotal > 0
      ? Math.round((info.memTotal / 1024 / 1024 / 1024) * 10) / 10
      : null;
  const ramUsedGiB =
    typeof info?.mem === 'number' && info.mem > 0
      ? Math.round((info.mem / 1024 / 1024 / 1024) * 10) / 10
      : null;

  return {
    id,
    name: row.name?.trim() || id,
    status: row.status?.trim() || 'unknown',
    cpuPercent: typeof info?.cpu === 'number' ? Math.round(info.cpu) : null,
    ramUsedGiB,
    ramTotalGiB,
    diskUsedPercent: typeof info?.disk === 'number' ? Math.round(info.disk) : null,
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

  let gpus: DriftGpuSnapshot[] | null = await loadDriftGpuSnapshots(fetchImpl);
  if (!gpus) {
    gpus = [
      { name: 'RTX 3060', vramUsedMiB: null, vramTotalMiB: null, temperatureC: null },
      { name: 'RTX 3080', vramUsedMiB: null, vramTotalMiB: null, temperatureC: null },
    ];
  }

  return {
    status: 'ready',
    adminUrl: adminUrl ?? effectiveBase,
    hosts,
    gpus,
  };
}