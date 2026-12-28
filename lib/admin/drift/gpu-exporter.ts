import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import type { DriftGpuPayload, DriftGpuSnapshot } from '@/lib/admin/drift/types';
import type { FetchFn } from '@/lib/admin/system-health/fetch-json';

function readGpuExporterUrl(): string | null {
  return validateAdminToolUrl(process.env.GPU_EXPORTER_INTERNAL_URL);
}

function parseMetricValue(line: string): number | null {
  const parts = line.trim().split(/\s+/);
  const value = parts.length >= 2 ? Number(parts[1]) : Number.NaN;
  if (!Number.isFinite(value)) return null;
  return value;
}

function labelValue(line: string, key: string): string | null {
  const match = line.match(new RegExp(`${key}="([^"]+)"`));
  return match?.[1] ?? null;
}

export function parseGpuSnapshotsFromPrometheus(prometheusText: string): DriftGpuSnapshot[] {
  const lines = prometheusText.split('\n');
  const usedMiBByKey = new Map<string, number>();
  const totalMiBByKey = new Map<string, number>();
  const tempByKey = new Map<string, number>();
  const nameByKey = new Map<string, string>();

  for (const line of lines) {
    if (line.startsWith('nvidia_smi_gpu_info')) {
      const uuid = labelValue(line, 'uuid') ?? labelValue(line, 'UUID');
      const name = labelValue(line, 'name');
      if (uuid && name) nameByKey.set(uuid, name);
      continue;
    }

    const uuid = labelValue(line, 'uuid');
    const index = labelValue(line, 'index') ?? labelValue(line, 'gpu');
    const key = uuid ?? index ?? '0';

    if (line.startsWith('nvidia_smi_memory_used_bytes')) {
      const bytes = parseMetricValue(line);
      if (bytes != null) usedMiBByKey.set(key, Math.round(bytes / (1024 * 1024)));
    }
    if (line.startsWith('nvidia_smi_memory_total_bytes')) {
      const bytes = parseMetricValue(line);
      if (bytes != null) totalMiBByKey.set(key, Math.round(bytes / (1024 * 1024)));
    }
    if (line.startsWith('nvidia_smi_temperature_gpu')) {
      const temp = parseMetricValue(line);
      if (temp != null) tempByKey.set(key, Math.round(temp));
    }

    if (line.startsWith('gpu_memory_used_mib')) {
      const value = parseMetricValue(line);
      if (value != null) usedMiBByKey.set(key, Math.round(value));
    }
    if (line.startsWith('gpu_memory_total_mib')) {
      const value = parseMetricValue(line);
      if (value != null) totalMiBByKey.set(key, Math.round(value));
    }
    if (line.startsWith('gpu_temperature_celsius')) {
      const value = parseMetricValue(line);
      if (value != null) tempByKey.set(key, Math.round(value));
    }
  }

  const keys = new Set([...usedMiBByKey.keys(), ...totalMiBByKey.keys(), ...tempByKey.keys()]);
  if (keys.size === 0) return [];

  const friendlyName = (key: string, position: number): string => {
    const fromInfo = nameByKey.get(key);
    if (fromInfo) return fromInfo;
    if (key === '0' || position === 0) return 'RTX 3060';
    if (key === '1' || position === 1) return 'RTX 3080';
    return `GPU ${key}`;
  };

  return [...keys]
    .sort((a, b) => String(a).localeCompare(String(b), 'en'))
    .map((key, position) => ({
      name: friendlyName(key, position),
      vramUsedMiB: usedMiBByKey.get(key) ?? null,
      vramTotalMiB: totalMiBByKey.get(key) ?? null,
      temperatureC: tempByKey.get(key) ?? null,
    }));
}

export async function loadDriftGpuSnapshots(
  fetchImpl: FetchFn = fetch,
): Promise<DriftGpuSnapshot[] | null> {
  const payload = await loadDriftGpuPayload(fetchImpl);
  if (payload.status !== 'ready') return null;
  return payload.gpus;
}

export async function loadDriftGpuPayload(
  fetchImpl: FetchFn = fetch,
): Promise<DriftGpuPayload> {
  const url = readGpuExporterUrl();
  if (!url) {
    return {
      status: 'not_configured',
      message: 'GPU-eksportør er ikke konfigurert (GPU_EXPORTER_INTERNAL_URL).',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'text/plain' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { status: 'unavailable', message: 'GPU-eksportør svarte med feil.' };
    }
    const text = await response.text();
    const gpus = parseGpuSnapshotsFromPrometheus(text);
    if (gpus.length === 0) {
      return { status: 'unavailable', message: 'Ingen GPU-metrics i svaret fra eksportøren.' };
    }
    return { status: 'ready', gpus };
  } catch {
    return { status: 'unavailable', message: 'Kunne ikke nå GPU-eksportøren.' };
  } finally {
    clearTimeout(timeout);
  }
}