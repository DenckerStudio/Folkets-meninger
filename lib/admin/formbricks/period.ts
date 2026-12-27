export function parseFormbricksResultsPeriodDays(
  raw: string | null | undefined,
): number | null {
  if (raw === null || raw === undefined || raw.trim() === '') {
    return 30;
  }
  const trimmed = raw.trim();
  if (trimmed === 'all') return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return 30;
  if (n > 365) return 365;
  return Math.floor(n);
}