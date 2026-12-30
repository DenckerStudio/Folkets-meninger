import assert from 'node:assert/strict';
import { planPersonalizationPatch } from './personalization-patch';

const emptyTopics = planPersonalizationPatch({});
assert.equal(emptyTopics.syncTopicNotifications, false);
assert.deepEqual(emptyTopics.updates, {});

const topicsOnly = planPersonalizationPatch({ topic_interests: ['Justis'] });
assert.equal(topicsOnly.syncTopicNotifications, true);
assert.deepEqual(topicsOnly.topic_interests, ['Justis']);

const skipTopics = planPersonalizationPatch({
  political_knowledge: 3,
  usage_purposes: ['vote'],
});
assert.equal(skipTopics.syncTopicNotifications, false);
assert.equal('topic_interests' in skipTopics.updates, false);

console.log('personalization-patch.test.ts: ok');