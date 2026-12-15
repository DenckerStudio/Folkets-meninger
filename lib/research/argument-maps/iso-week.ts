const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Mandagsdato (YYYY-MM-DD, UTC) → ISO-uke «YYYY-Www». */
export function isoWeekFromWeekStart(weekStart: string): string | null {
  if (!ISO_DATE_RE.test(weekStart)) return null;
  const [year, month, day] = weekStart.split('-').map((part) => Number(part));
  if (!year || !month || !day) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const target = new Date(date.valueOf());
  const dayNr = (date.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setUTCFullYear(year, 0, 1);
  if (target.getUTCDay() !== 4) {
    target.setUTCDate(1 + ((4 - target.getUTCDay() + 7) % 7));
  }
  const week = 1 + Math.ceil((firstThursday - target.valueOf()) / 604_800_000);
  const isoYear = new Date(firstThursday).getUTCFullYear();
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}