import { validateAdminToolUrl } from '@/lib/admin/ops-tools/validate-admin-tool-url';
import type { DriftGpuSnapshot } from '@/lib/admin/drift/types';
import type { FetchFn } from '@/lib/admin/system-health/fetch-json';

function readGpuExporterUrl(): string | null {
  return validateAdminToolUrl(process.env.GPU_EXPORTER_INTERNAL_URL);
}

function parseMiBFromLine(line: string, metricName: string): number | null {
  if (!line.startsWith(metricName)) return null;
  const parts = line.trim().split(/\s+/);
  const value = parts.length >= 2 ? Number(parts[1]) : Number.NaN;
  if (!Number.isFinite(value)) return null;
  return Math.round(value);
}

function parseGpuSnapshots(prometheusText: string): DriftGpuSnapshot[] {
  const lines = prometheusText.split('\n');
  const usedByIndex = new Map<string, number>();
  const totalByIndex = new Map<string, number>();
  const tempByIndex = new Map<string, number>();

  for (const line of lines) {
    if (line.startsWith('gpu_memory_used_mib')) {
      const idx = line.match(/index="(\d+)"/)?.[1] ?? line.match(/gpu="(\d+)"/)?.[1] ?? '0';
      const value = parseMiBFromLine(line, 'gpu_memory_used_mib');
      if (value != null) usedByIndex.set(idx, value);
    }
    if (line.startsWith('gpu_memory_total_mib')) {
      const idx = line.match(/index="(\d+)"/)?.[1] ?? line.match(/gpu="(\d+)"/)?.[1] ?? '0';
      const value = parseMiBFromLine(line, 'gpu_memory_total_mib');
      if (value != null) totalByIndex.set(idx, value);
    }
    if (line.startsWith('gpu_temperature_celsius')) {
      const idx = line.match(/index="(\d+)"/)?.[1] ?? line.match(/gpu="(\d+)"/)?.[1] ?? '0';
      const value = parseMiBFromLine(line, 'gpu_temperature_celsius');
      if (value != null) tempByIndex.set(idx, value);
    }
    if (line.startsWith('nvidia_gpu_memory_used_bytes')) {
      const idx = line.match(/gpu="(\d+)"/)?.[1] ?? '0';
      const parts = line.trim().split(/\s+/);
      const bytes = parts.length >= 2 ? Number(parts[1]) : Number.NaN;
      if (Number.isFinite(bytes)) usedByIndex.set(idx, Math.round(bytes / (1024 * 1024)));
    }
    if (line.startsWith('nvidia_gpu_memory_total_bytes')) {
      const idx = line.match(/gpu="(\d+)"/)?.[1] ?? '0';
      const parts = line.trim().split(/\s+/);
      const bytes = parts.length >= 2 ? Number(parts[1]) : Number.NaN;
      if (Number.isFinite(bytes)) totalByIndex.set(idx, Math.round(bytes / (1024 * 1024)));
    }
  }

  const indices = new Set([...usedByIndex.keys(), ...totalByIndex.keys(), ...tempByIndex.keys()]);
  if (indices.size === 0) {
    return [
      { name: 'RTX 3060', vramUsedMiB: null, vramTotalMiB: null, temperatureC: null },
      { name: 'RTX 3080', vramUsedMiB: null, vramTotalMiB: null, temperatureC: null },
    ];
  }

  const labelForIndex = (idx: string): string => {
    if (idx === '0') return 'RTX 3060';
    if (idx === '1') return 'RTX 3080';
    return `GPU ${idx}`;
  };

  return [...indices]
    .sort((a, b) => Number(a) - Number(b))
    .map((idx) => ({
      name: labelForIndex(idx),
      vramUsedMiB: usedByIndex.get(idx) ?? null,
      vramTotalMiB: totalByIndex.get(idx) ?? null,
      temperatureC: tempByIndex.get(idx) ?? null,
    }));
}

export async function loadDriftGpuSnapshots(
  fetchImpl: FetchFn = fetch,
): Promise<DriftGpuSnapshot[] | null> {
  const url = readGpuExporterUrl();
  if (!url) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'text/plain' },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const text = await response.text();
    return parseGpuSnapshots(text);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}