const NB_DATE: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Oslo',
};

export function parseSupportPoolInstant(iso: string): Date | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms);
}

export function isBeforeSupportPoolPeriodStart(periodStartIso: string, now: Date = new Date()): boolean {
  const start = parseSupportPoolInstant(periodStartIso);
  if (!start) return false;
  return start.getTime() > now.getTime();
}

export function formatSupportPoolPeriodStartLabel(periodStartIso: string): string | null {
  const start = parseSupportPoolInstant(periodStartIso);
  if (!start) return null;
  return start.toLocaleDateString('nb-NO', NB_DATE);
}