import assert from 'node:assert/strict';
import {
  hasAccountPersonalization,
  normalizePoliticalKnowledge,
  normalizeTopicInterests,
  normalizeUsagePurposes,
  shouldShowExtraPoliticalHelp,
} from './user-personalization';

assert.deepEqual(normalizeTopicInterests(['Justis', 'Ugyldig', 'Justis']), ['Justis']);
assert.deepEqual(normalizeUsagePurposes(['vote', 'vote', 'bad']), ['vote']);
assert.equal(normalizePoliticalKnowledge(2), 2);
assert.equal(normalizePoliticalKnowledge(9), null);
assert.equal(shouldShowExtraPoliticalHelp(2), true);
assert.equal(shouldShowExtraPoliticalHelp(4), false);
assert.equal(
  hasAccountPersonalization({
    topic_interests: [],
    political_knowledge: null,
    usage_purposes: ['vote'],
    updated_at: null,
  }),
  true,
);

console.log('user-personalization.test.ts: ok');