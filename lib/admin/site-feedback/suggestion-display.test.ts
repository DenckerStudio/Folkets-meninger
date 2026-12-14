import assert from 'node:assert/strict';
import {
  formatSuggestedCategory,
  siteFeedbackHasSuggestion,
  suggestedCategoryIsPrivacyFlag,
} from '@/lib/admin/site-feedback/suggestion-display';

assert.equal(siteFeedbackHasSuggestion({ suggested_at: null, suggested_category: null, suggested_duplicate_of: null, suggested_spam: null, suggested_privacy_flag: null, suggestion_model: null }), false);
assert.equal(
  siteFeedbackHasSuggestion({
    suggested_at: '2026-01-01T00:00:00Z',
    suggested_category: null,
    suggested_duplicate_of: null,
    suggested_spam: null,
    suggested_privacy_flag: null,
    suggestion_model: null,
  }),
  true,
);
assert.equal(formatSuggestedCategory('feil'), 'Feil');
assert.equal(suggestedCategoryIsPrivacyFlag('personvern'), true);
assert.equal(suggestedCategoryIsPrivacyFlag('feil'), false);