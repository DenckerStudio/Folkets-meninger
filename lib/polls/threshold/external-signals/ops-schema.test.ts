import assert from 'node:assert/strict';
import {
  parseTopicExternalSignalsBatchBody,
  topicExternalSignalUpsertKey,
} from '@/lib/polls/threshold/external-signals/ops-schema';

const validItem = {
  kind: 'regjeringen_horing' as const,
  external_id: 'horing-42',
  title: 'Høring om skole',
  url: 'https://www.regjeringen.no/horing/42',
  source: 'regjeringen.no',
  published_at: '2026-12-10T10:00:00+00:00',
  deadline_at: '2027-01-15T23:59:59+00:00',
  related_issue_ids: ['103102'],
};

const parsed = parseTopicExternalSignalsBatchBody({ items: [validItem] });
assert.equal(parsed.ok, true);

const httpUrl = parseTopicExternalSignalsBatchBody({
  items: [{ ...validItem, url: 'http://example.com/x' }],
});
assert.equal(httpUrl.ok, false);

const tooMany = parseTopicExternalSignalsBatchBody({
  items: Array.from({ length: 101 }, (_, i) => ({
    ...validItem,
    external_id: `id-${i}`,
  })),
});
assert.equal(tooMany.ok, false);

assert.equal(
  topicExternalSignalUpsertKey('rss_headline', 'abc'),
  topicExternalSignalUpsertKey('rss_headline', 'abc'),
);
assert.notEqual(
  topicExternalSignalUpsertKey('rss_headline', 'a'),
  topicExternalSignalUpsertKey('rss_headline', 'b'),
);

console.log('lib/polls/threshold/external-signals/ops-schema.test.ts ok');