import type { WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';
import {
  isBlogApprovalHoldingFingerprint,
  isWeeklyNewsletterFingerprint,
} from '@/lib/admin/publishing-studio/newsletter-week';

const WEEKLY_SECTION_MARKER = '1. Ukens viktigste sak';

export type NewsletterDraftTargetRow = {
  workflowStatus: string;
  listmonkCampaignRef: string | null;
  scheduledAt: string | null;
  generationFingerprint: string | null;
  bodyHtml: string;
  weeklySources: WeeklyNewsletterSources | null;
};

export function isNewsletterWorkflowOpenForContentPatch(status: string): boolean {
  return status === 'til_godkjenning' || status === 'draft';
}

export function isNewsletterDraftUnscheduledOpen(row: NewsletterDraftTargetRow): boolean {
  if (row.workflowStatus === 'godkjent' || row.workflowStatus === 'avvist') return false;
  if (row.workflowStatus === 'scheduled' || row.scheduledAt?.trim()) return false;
  if (row.listmonkCampaignRef?.trim()) return false;
  return isNewsletterWorkflowOpenForContentPatch(row.workflowStatus);
}

export function draftHasIngestedWeeklyContent(row: {
  bodyHtml: string;
  weeklySources: WeeklyNewsletterSources | null;
}): boolean {
  if (row.weeklySources && typeof row.weeklySources === 'object') {
    const keys = Object.keys(row.weeklySources as Record<string, unknown>);
    if (keys.length > 0) return true;
  }
  return row.bodyHtml.includes(WEEKLY_SECTION_MARKER);
}

export function isOpenWeeklyNewsletterTarget(row: NewsletterDraftTargetRow): boolean {
  if (!isWeeklyNewsletterFingerprint(row.generationFingerprint)) return false;
  return isNewsletterDraftUnscheduledOpen(row);
}

export function isOpenBlogApprovalHoldingTarget(row: NewsletterDraftTargetRow): boolean {
  if (!isBlogApprovalHoldingFingerprint(row.generationFingerprint)) return false;
  return isNewsletterDraftUnscheduledOpen(row);
}

export function canFoldBlogHoldingIntoWeeklyIngest(row: NewsletterDraftTargetRow): boolean {
  if (!isBlogApprovalHoldingFingerprint(row.generationFingerprint)) return false;
  return isNewsletterDraftUnscheduledOpen(row);
}