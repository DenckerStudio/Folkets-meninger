import { startOfIsoWeekOslo } from '@/lib/admin/redaksjonell-kalender/oslo-week';
import { isoWeekFromWeekStart } from '@/lib/research/argument-maps/iso-week';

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

export function currentOsloIsoWeekKey(now: Date = new Date()): string {
  const monday = startOfIsoWeekOslo(now);
  return isoWeekFromWeekStart(formatUtcDateYmd(monday)) ?? '';
}

export function weeklyNewsletterFingerprintForWeek(weekKey: string): string {
  return normalizeWeeklyNewsletterWeekFingerprint(weekKey);
}

const HOLDING_PREFIX = 'blog_approval_newsletter_week:';

export function blogApprovalHoldingWeekFingerprint(weekKey: string): string {
  const normalized = normalizeWeeklyNewsletterWeekFingerprint(weekKey).replace(
    /^weekly_newsletter:/,
    '',
  );
  return normalized ? `${HOLDING_PREFIX}${normalized}` : '';
}

export function isBlogApprovalHoldingFingerprint(fingerprint: string | null | undefined): boolean {
  return Boolean(fingerprint?.trim().startsWith(HOLDING_PREFIX));
}

export function isWeeklyNewsletterFingerprint(fingerprint: string | null | undefined): boolean {
  return Boolean(fingerprint?.trim().startsWith('weekly_newsletter:'));
}