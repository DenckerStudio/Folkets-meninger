import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import type {
  WeeklyNewsletterDraft,
  WeeklyNewsletterSectionId,
  WeeklyNewsletterSources,
} from '@/lib/admin/publishing-studio/weekly-newsletter/types';

const ALL_SECTIONS_TRUE: Record<WeeklyNewsletterSectionId, boolean> = {
  'ukens-sak': true,
  'hva-folk-lurte': true,
  'ord-vs-handling': true,
  'hva-folk-mener': true,
  horinger: true,
};

const EMPTY_WEEKLY_SOURCES: WeeklyNewsletterSources = {
  generatedAt: '',
  windowLabel: '',
  ukensSak: null,
  searchInsight: {
    topPages: [],
    topSearches: [],
    whySummary: '',
    whySource: 'deterministic',
  },
  ordVsHandling: null,
  folkMener: null,
  hearings: [],
};

export function newsletterDraftIsWeeklySaved(row: NewsletterDraftRow): boolean {
  const hasBody = row.bodyHtml.trim().length > 0;
  const hasSources =
    row.weeklySources !== null &&
    typeof row.weeklySources === 'object' &&
    !Array.isArray(row.weeklySources) &&
    Object.keys(row.weeklySources as Record<string, unknown>).length > 0;
  return hasBody || hasSources;
}

export function weeklyNewsletterDraftFromNewsletterRow(
  row: NewsletterDraftRow,
): WeeklyNewsletterDraft | null {
  if (!newsletterDraftIsWeeklySaved(row)) return null;
  const sources = (row.weeklySources as WeeklyNewsletterSources | null) ?? EMPTY_WEEKLY_SOURCES;
  return {
    subject: row.subject,
    preheader: row.preheader,
    html: row.bodyHtml,
    sections: ALL_SECTIONS_TRUE,
    sources,
  };
}