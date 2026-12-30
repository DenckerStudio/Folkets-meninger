import assert from 'node:assert/strict';
import {
  PERSONALIZATION_USERS_DB_COLUMNS,
  personalizationUsersRowFromPatch,
  planPersonalizationPatch,
} from './personalization-patch';

const emptyTopics = planPersonalizationPatch({});
assert.equal(emptyTopics.syncTopicNotifications, false);
assert.deepEqual(emptyTopics.updates, {});

const topicsOnly = planPersonalizationPatch({ topic_interests: ['Justis'] });
assert.equal(topicsOnly.syncTopicNotifications, true);
assert.deepEqual(topicsOnly.topic_interests, ['Justis']);

const row = personalizationUsersRowFromPatch({
  topic_interests: ['Justis'],
  usage_purposes: ['vote'],
  political_knowledge: 2,
});

assert.deepEqual(Object.keys(row).sort(), [
  PERSONALIZATION_USERS_DB_COLUMNS.political_knowledge,
  PERSONALIZATION_USERS_DB_COLUMNS.topic_interests,
  PERSONALIZATION_USERS_DB_COLUMNS.usage_purposes,
]);
assert.equal(row.personalization_political_knowledge, 2);
assert.equal(row.political_knowledge, undefined);

console.log('personalization-patch.test.ts: ok');