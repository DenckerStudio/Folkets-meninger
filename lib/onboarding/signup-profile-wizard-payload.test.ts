import assert from 'node:assert/strict';
import type { SignupProfileQuestionId } from '@/lib/onboarding/signup-profile-config';
import {
  clearQuestionDraft,
  type SignupProfileDraft,
} from '@/components/onboarding/signup-profile-wizard';

function buildAccountPayloadFrom(
  answeredIds: Set<SignupProfileQuestionId>,
  state: SignupProfileDraft,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (answeredIds.has('topics')) body.topic_interests = state.topic_interests;
  if (answeredIds.has('knowledge')) body.political_knowledge = state.political_knowledge;
  if (answeredIds.has('purpose')) body.usage_purposes = state.usage_purposes;
  return body;
}

function buildAnonymousPayloadFrom(
  answeredIds: Set<SignupProfileQuestionId>,
  state: SignupProfileDraft,
) {
  const parts = { referral_source: null as string | null, fylke_code: null as string | null, age_group: null as string | null };
  if (answeredIds.has('referral') && state.referral_source) parts.referral_source = state.referral_source;
  if (answeredIds.has('fylke') && state.fylke_code.trim()) parts.fylke_code = state.fylke_code.trim();
  if (answeredIds.has('age') && state.age_group) parts.age_group = state.age_group;
  return parts;
}

const draft: SignupProfileDraft = {
  referral_source: null,
  political_knowledge: null,
  topic_interests: [],
  usage_purposes: [],
  fylke_code: '',
  age_group: '25-34',
};

const answered = new Set<SignupProfileQuestionId>(['age']);
const skippedLast = clearQuestionDraft(draft, 'age');
const skippedAnswered = new Set<SignupProfileQuestionId>();

assert.deepEqual(buildAnonymousPayloadFrom(answered, draft).age_group, '25-34');
assert.equal(buildAnonymousPayloadFrom(skippedAnswered, skippedLast).age_group, null);

console.log('signup-profile-wizard-payload.test.ts: ok');