export function normalizeWeeklyNewsletterWeekFingerprint(weekKey: string): string {
  const trimmed = weekKey.trim();
  if (!trimmed) return '';
  return trimmed.startsWith('weekly_newsletter:') ? trimmed : `weekly_newsletter:${trimmed}`;
}

export function formatUtcDateYmd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function weeklyNewsletterFingerprintForWeek(weekKey: string): string {
  return normalizeWeeklyNewsletterWeekFingerprint(weekKey);
}

export function isWeeklyNewsletterFingerprint(fingerprint: string | null | undefined): boolean {
  return Boolean(fingerprint?.trim().startsWith('weekly_newsletter:'));
}