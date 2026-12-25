import type { EditorialCalendarChannel, EditorialCalendarStatus } from '@/lib/admin/redaksjonell-kalender/types';

export const EDITORIAL_CALENDAR_FETCH_TIMEOUT_MS = 4_500;

/** Blogg: nylig publiserte innlegg innen dette vinduet vises i kalenderen. */
export const EDITORIAL_BLOG_PUBLISHED_LOOKBACK_DAYS = 60;

export const EDITORIAL_CHANNEL_LABELS: Record<EditorialCalendarChannel, string> = {
  blogg: 'Blogg',
  nyhetsbrev: 'Nyhetsbrev',
  some: 'Sosiale medier',
};

export const EDITORIAL_STATUS_LABELS: Record<EditorialCalendarStatus, string> = {
  utkast: 'Utkast',
  planlagt: 'Planlagt',
  publisert: 'Publisert',
};

export const EDITORIAL_CHANNEL_BADGE_CLASS: Record<EditorialCalendarChannel, string> = {
  blogg: 'bg-brand/15 text-brand border-brand/25',
  nyhetsbrev: 'bg-violet-100 text-violet-900 border-violet-200 dark:bg-violet-950/40 dark:text-violet-100 dark:border-violet-800',
  some: 'bg-rose-100 text-rose-900 border-rose-200 dark:bg-rose-950/40 dark:text-rose-100 dark:border-rose-800',
};

export const EDITORIAL_STATUS_BADGE_CLASS: Record<EditorialCalendarStatus, string> = {
  utkast: 'bg-muted text-muted-foreground border-border',
  planlagt: 'bg-amber-100 text-amber-950 border-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:border-amber-800',
  publisert: 'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:border-emerald-800',
};