const MS_PER_DAY = 86_400_000;

export function parseActivityIso(iso: string): number | null {
  const trimmed = iso.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function ageWholeDays(fromMs: number, nowMs: number): number {
  const delta = nowMs - fromMs;
  if (delta < 0) return 0;
  return Math.floor(delta / MS_PER_DAY);
}

export function isOlderThanDays(fromMs: number, nowMs: number, days: number): boolean {
  return nowMs - fromMs > days * MS_PER_DAY;
}

export function isWithinLastDays(fromMs: number, nowMs: number, days: number): boolean {
  const delta = nowMs - fromMs;
  return delta >= 0 && delta <= days * MS_PER_DAY;
}

export function maxActivityIso(dates: Array<string | null | undefined>): string | null {
  let bestMs = -1;
  let bestIso: string | null = null;
  for (const raw of dates) {
    if (raw == null) continue;
    const ms = parseActivityIso(raw);
    if (ms == null || ms <= bestMs) continue;
    bestMs = ms;
    bestIso = raw;
  }
  return bestIso;
}

export { MS_PER_DAY };