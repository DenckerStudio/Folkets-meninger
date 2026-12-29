import { isWeeklyNewsletterFingerprint } from '@/lib/admin/publishing-studio/newsletter-week';

export type NewsletterDraftTargetRow = {
  workflowStatus: string;
  listmonkCampaignRef: string | null;
  scheduledAt: string | null;
  generationFingerprint: string | null;
  bodyHtml: string;
  weeklySources: unknown;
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

export function isOpenWeeklyNewsletterTarget(row: NewsletterDraftTargetRow): boolean {
  if (!isWeeklyNewsletterFingerprint(row.generationFingerprint)) return false;
  return isNewsletterDraftUnscheduledOpen(row);
}
