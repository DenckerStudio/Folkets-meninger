import type { SiteFeedbackCategory } from '@/lib/admin/site-feedback/constants';

export function isPersonvernSiteFeedbackCategory(category: SiteFeedbackCategory): boolean {
  return category === 'personvern';
}