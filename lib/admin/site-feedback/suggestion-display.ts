import {
  isSiteFeedbackCategory,
  siteFeedbackCategoryLabel,
  type SiteFeedbackCategory,
} from '@/lib/admin/site-feedback/constants';

export type SiteFeedbackSuggestionFields = {
  suggested_category: string | null;
  suggested_duplicate_of: string | null;
  suggested_spam: boolean | null;
  suggested_privacy_flag: boolean | null;
  suggestion_model: string | null;
  suggested_at: string | null;
};

export function siteFeedbackHasSuggestion(row: SiteFeedbackSuggestionFields): boolean {
  return Boolean(
    row.suggested_at ||
      row.suggested_category ||
      row.suggested_duplicate_of ||
      row.suggested_spam === true ||
      row.suggested_privacy_flag === true ||
      row.suggestion_model,
  );
}

export function formatSuggestedCategory(value: string | null): string | null {
  if (!value) return null;
  if (isSiteFeedbackCategory(value)) {
    return siteFeedbackCategoryLabel(value);
  }
  return value;
}

export function suggestedCategoryIsPrivacyFlag(category: string | null): boolean {
  return category === 'personvern';
}

export type { SiteFeedbackCategory };