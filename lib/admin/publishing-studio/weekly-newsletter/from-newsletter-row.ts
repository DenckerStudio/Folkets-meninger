import type { NewsletterDraftRow } from '@/lib/admin/publishing-studio/service';
import {
  EMPTY_WEEKLY_NEWSLETTER_SOURCES,
  normalizeWeeklySources,
} from '@/lib/admin/publishing-studio/weekly-newsletter/normalize-weekly-sources';
import type {
  WeeklyNewsletterDraft,
  WeeklyNewsletterSectionId,
} from '@/lib/admin/publishing-studio/weekly-newsletter/types';

const ALL_SECTIONS_TRUE: Record<WeeklyNewsletterSectionId, boolean> = {
  'ukens-sak': true,
  'hva-folk-lurte': true,
  'ord-vs-handling': true,
  'hva-folk-mener': true,
  horinger: true,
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
  const sources =
    row.weeklySources !== null
      ? normalizeWeeklySources(row.weeklySources)
      : EMPTY_WEEKLY_NEWSLETTER_SOURCES;
  return {
    subject: row.subject,
    preheader: row.preheader,
    html: row.bodyHtml,
    sections: ALL_SECTIONS_TRUE,
    sources,
  };
}