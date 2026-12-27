export type GodkjenningClientApiPaths = {
  queue: string;
  review: string;
  batch: string;
  aiSummaries: string;
  issueTranslations: string;
  contentFeedback: string;
};

export const defaultGodkjenningClientApiPaths: GodkjenningClientApiPaths = {
  queue: '/api/admin/redaksjonspult/queue',
  review: '/api/admin/redaksjonspult/review',
  batch: '/api/admin/godkjenning/batch',
  aiSummaries: '/api/admin/ai-summaries',
  issueTranslations: '/api/admin/issue-translations',
  contentFeedback: '/api/admin/content-feedback',
};

export const godkjenningQueueE2eClientApiPaths: GodkjenningClientApiPaths = {
  queue: '/api/e2e/godkjenning-queue/queue',
  review: '/api/e2e/godkjenning-queue/review',
  batch: '/api/e2e/godkjenning-queue/batch',
  aiSummaries: '/api/e2e/godkjenning-queue/ai-summaries',
  issueTranslations: '/api/e2e/godkjenning-queue/issue-translations',
  contentFeedback: '/api/e2e/godkjenning-queue/content-feedback',
};