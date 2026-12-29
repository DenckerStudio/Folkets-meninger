import { APP_TIME_ZONE } from '@/lib/format/date';
import { addOsloCalendarDays, startOfIsoWeekOslo } from '@/lib/admin/redaksjonell-kalender/oslo-week';
import {
  formatUtcDateYmd,
  isBlogApprovalHoldingFingerprint,
  normalizeWeeklyNewsletterWeekFingerprint,
} from '@/lib/admin/publishing-studio/newsletter-week';
import { isoWeekFromWeekStart } from '@/lib/research/argument-maps/iso-week';

const ISO_WEEK_KEY_RE = /^(\d{4})-W(\d{2})$/;

export function holdingFingerprintWeekSortKey(fingerprint: string | null | undefined): string {
  if (!fingerprint?.trim() || !isBlogApprovalHoldingFingerprint(fingerprint)) return '';
  const week = fingerprint.replace(/^blog_approval_newsletter_week:/, '');
  return week.trim();
}

export function normalizePlainIsoWeekKey(weekKey: string): string {
  return normalizeWeeklyNewsletterWeekFingerprint(weekKey).replace(/^weekly_newsletter:/, '');
}

function mondayUtcNoonForIsoWeekKey(weekKey: string): Date | null {
  const plain = normalizePlainIsoWeekKey(weekKey);
  const match = ISO_WEEK_KEY_RE.exec(plain);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (!year || !week) return null;
  const jan4 = new Date(Date.UTC(year, 0, 4, 12, 0, 0));
  const dayNr = (jan4.getUTCDay() + 6) % 7;
  const mondayWeek1 = new Date(jan4);
  mondayWeek1.setUTCDate(jan4.getUTCDate() - dayNr);
  const monday = new Date(mondayWeek1);
  monday.setUTCDate(mondayWeek1.getUTCDate() + (week - 1) * 7);
  return monday;
}

export function nextIsoWeekKeyAfter(weekKey: string): string {
  const monday = mondayUtcNoonForIsoWeekKey(weekKey);
  if (!monday) return '';
  const nextMonday = addOsloCalendarDays(monday, 7);
  return isoWeekFromWeekStart(formatUtcDateYmd(nextMonday)) ?? '';
}

/** Fredag 10:00 Europe/Oslo i inneværende uke — etter dette går nye bloggposter til neste ukes holding. */
export function isPastWeeklyNewsletterBlogHoldingCutoffOslo(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    weekday: 'short',
    hour: 'numeric',
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const weekdayIndex =
    (
      { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 } as Record<string, number>
    )[weekday] ?? 0;

  if (weekdayIndex > 4) return true;
  if (weekdayIndex < 4) return false;
  return hour >= 10;
}

export function shouldRouteBlogApprovalToNextWeekHolding(input: {
  weeklyDraftExists: boolean;
  weeklyDraftOpen: boolean;
  now?: Date;
}): boolean {
  if (!input.weeklyDraftExists) return false;
  if (!input.weeklyDraftOpen) return true;
  return isPastWeeklyNewsletterBlogHoldingCutoffOslo(input.now);
}

export function currentOsloIsoWeekKeyFromDate(now: Date): string {
  const monday = startOfIsoWeekOslo(now);
  return isoWeekFromWeekStart(formatUtcDateYmd(monday)) ?? '';
}