export const SITE_FEEDBACK_STATUSES = ['ny', 'lest', 'besvart'] as const;
export type SiteFeedbackStatus = (typeof SITE_FEEDBACK_STATUSES)[number];

export const SITE_FEEDBACK_CATEGORIES = [
  'idé',
  'feil',
  'spørsmål',
  'skjevhet',
  'personvern',
  'annet',
] as const;
export type SiteFeedbackCategory = (typeof SITE_FEEDBACK_CATEGORIES)[number];

export function isSiteFeedbackStatus(value: unknown): value is SiteFeedbackStatus {
  return typeof value === 'string' && (SITE_FEEDBACK_STATUSES as readonly string[]).includes(value);
}

export function isSiteFeedbackCategory(value: unknown): value is SiteFeedbackCategory {
  return typeof value === 'string' && (SITE_FEEDBACK_CATEGORIES as readonly string[]).includes(value);
}

const STATUS_LABELS: Record<SiteFeedbackStatus, string> = {
  ny: 'Ny',
  lest: 'Lest',
  besvart: 'Besvart',
};

const CATEGORY_LABELS: Record<SiteFeedbackCategory, string> = {
  idé: 'Idé',
  feil: 'Feil',
  'spørsmål': 'Spørsmål',
  skjevhet: 'Skjevhet',
  personvern: 'Personvern / innsyn og sletting',
  annet: 'Annet',
};

export function siteFeedbackStatusLabel(status: SiteFeedbackStatus): string {
  return STATUS_LABELS[status];
}

export function siteFeedbackCategoryLabel(category: SiteFeedbackCategory): string {
  return CATEGORY_LABELS[category];
}