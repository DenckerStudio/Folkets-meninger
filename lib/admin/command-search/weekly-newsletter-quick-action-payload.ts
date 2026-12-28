import type { WeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/types';

/** Payload til createNewsletterDraftForAdmin fra Cmd+K «ukens nyhetsbrev». */
export function buildWeeklyNewsletterQuickActionCreatePayload(built: WeeklyNewsletterDraft) {
  const plainIntro = built.preheader.trim() || built.sources.searchInsight.whySummary.trim();
  return {
    subject: built.subject,
    preheader: built.preheader,
    intro_text: plainIntro,
    body_html: built.html,
    weekly_sources: built.sources,
    items: [] as const,
    workflow_status: 'draft' as const,
    draft_name: 'Cmd+K ukentlig',
  };
}