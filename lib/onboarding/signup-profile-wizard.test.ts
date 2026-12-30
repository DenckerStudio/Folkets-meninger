import assert from 'node:assert/strict';
import {
  clearQuestionDraft,
  type SignupProfileDraft,
} from '@/components/onboarding/signup-profile-wizard';

const draft: SignupProfileDraft = {
  referral_source: 'search',
  political_knowledge: 3,
  topic_interests: ['Justis'],
  usage_purposes: ['vote'],
  fylke_code: '03',
  age_group: '18-24',
};

assert.equal(clearQuestionDraft(draft, 'referral').referral_source, null);
assert.deepEqual(clearQuestionDraft(draft, 'topics').topic_interests, []);
assert.equal(clearQuestionDraft(draft, 'knowledge').political_knowledge, null);
assert.equal(clearQuestionDraft(draft, 'age').age_group, null);

console.log('signup-profile-wizard.test.ts: ok');