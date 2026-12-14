/** Values accepted by POST /api/feedback (DB CHECK extended in separate migration). */
export const SITE_FEEDBACK_CATEGORY_IDS = [
  'idé',
  'feil',
  'spørsmål',
  'skjevhet',
  'personvern',
  'annet',
] as const;

export type SiteFeedbackCategoryId = (typeof SITE_FEEDBACK_CATEGORY_IDS)[number];

const CATEGORY_SET = new Set<string>(SITE_FEEDBACK_CATEGORY_IDS);

export function isSiteFeedbackCategory(value: string): value is SiteFeedbackCategoryId {
  return CATEGORY_SET.has(value);
}