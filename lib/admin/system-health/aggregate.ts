import type { FetchFn } from '@/lib/admin/system-health/fetch-json';
import { loadSystemHealthEditorialDrafts } from '@/lib/admin/system-health/editorial-drafts';
import { loadSystemHealthGlitchTip } from '@/lib/admin/system-health/glitchtip';
import { loadSystemHealthLocalAi } from '@/lib/admin/system-health/local-ai';
import { loadSystemHealthN8n } from '@/lib/admin/system-health/n8n';
import { loadSystemHealthRybbit } from '@/lib/admin/system-health/rybbit';
import { loadSystemHealthUptimeKuma } from '@/lib/admin/system-health/uptime-kuma';
import type {
  SystemHealthRybbitPeriodHours,
  SystemHealthSnapshot,
} from '@/lib/admin/system-health/types';

export type LoadSystemHealthOptions = {
  rybbitPeriodHours?: SystemHealthRybbitPeriodHours;
  fetchImpl?: FetchFn;
};

export async function loadSystemHealthSnapshot(
  options: LoadSystemHealthOptions = {},
): Promise<SystemHealthSnapshot> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const rybbitPeriodHours = options.rybbitPeriodHours ?? 24;

  const [n8n, glitchtip, rybbit, editorialDrafts, uptimeKuma, localAi] = await Promise.all([
    loadSystemHealthN8n(fetchImpl),
    loadSystemHealthGlitchTip(fetchImpl),
    loadSystemHealthRybbit(rybbitPeriodHours, fetchImpl),
    loadSystemHealthEditorialDrafts(),
    loadSystemHealthUptimeKuma(fetchImpl),
    loadSystemHealthLocalAi(fetchImpl),
  ]);

  return {
    updatedAt: new Date().toISOString(),
    n8n,
    glitchtip,
    rybbit,
    editorialDrafts,
    uptimeKuma,
    localAi,
  };
}