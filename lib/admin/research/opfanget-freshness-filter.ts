import type { OppfangetRow } from '@/lib/admin/oppfanget/types';

export type OppfangetFreshnessFilterConfig = {
  staleDays?: number;
  recentDays?: number;
  nowMs?: number;
};

function readDays(envKey: string, fallback: number): number {
  const raw = process.env[envKey];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Deterministic staleness filter for Research «Oppfanget» (configurable via env). */
export function filterOppfangetRowsByFreshness(
  rows: OppfangetRow[],
  config: OppfangetFreshnessFilterConfig = {},
): OppfangetRow[] {
  const staleDays = config.staleDays ?? readDays('ADMIN_RESEARCH_STALE_DAYS', 90);
  const recentDays = config.recentDays ?? readDays('ADMIN_RESEARCH_RECENT_DAYS', 30);
  const staleMs = staleDays * 86_400_000;
  const recentMs = recentDays * 86_400_000;
  const nowMs = config.nowMs ?? Date.now();

  return rows.filter((row) => {
    const lastMs = Date.parse(row.lastSeenAt);
    const ageMs = Number.isNaN(lastMs) ? staleMs + 1 : nowMs - lastMs;
    if (ageMs <= staleMs) return true;
    if (row.rowKind === 'reddit' && ageMs <= recentMs) return true;
    console.info(
      '[research] hopper over stale rad',
      JSON.stringify({
        id: row.id,
        ageDays: Math.round(ageMs / 86_400_000),
        reason: 'ingen_aktivitet_90d',
      }),
    );
    return false;
  });
}