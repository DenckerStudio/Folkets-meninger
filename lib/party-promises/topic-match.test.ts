import assert from 'node:assert/strict';
import {
  buildSakPartyPromiseTopicFilter,
  filterPartyPromisesForSak,
  matchesPartyPromiseTopic,
} from '@/lib/party-promises/topic-match';

assert.equal(
  buildSakPartyPromiseTopicFilter({
    title: 'Om endringer i skatteloven',
    tags: ['skatt', 'økonomi'],
    category: null,
  }),
  'skatt',
);

assert.equal(
  buildSakPartyPromiseTopicFilter({
    title: 'Kort tittel',
    tags: [],
    category: 'Helse',
  }),
  'Helse',
);

assert.equal(matchesPartyPromiseTopic('Lavere skatt for lavinntekt', 'skatt'), true);
assert.equal(matchesPartyPromiseTopic('Lavere avgift', 'skatt'), false);

const filtered = filterPartyPromisesForSak(
  [
    {
      promise_text: 'Mer til helse',
      summary: null,
      chapter: null,
      program_title: 'Program',
      topic_tags: ['helse'],
    },
    {
      promise_text: 'Mer vei',
      summary: null,
      chapter: null,
      program_title: 'Program',
      topic_tags: ['transport'],
    },
  ],
  { topicFilter: 'helse', tags: ['helse'] },
);
assert.equal(filtered.length, 1);
assert.equal(filtered[0]?.promise_text, 'Mer til helse');

console.log('lib/party-promises/topic-match.test.ts ok');