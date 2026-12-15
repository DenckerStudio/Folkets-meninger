import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTopicExternalSignalsBatchBody } from '@/lib/polls/threshold/external-signals/ops-schema';

const route = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');

assert.match(route, /verifyOpsSecret/);
assert.match(route, /parseTopicExternalSignalsBatchBody/);
assert.match(route, /upsertTopicExternalSignals/);
assert.match(route, /upserted/);

const parsed = parseTopicExternalSignalsBatchBody({
  items: [
    {
      kind: 'rss_headline',
      external_id: 'x-1',
      title: 'Tittel',
      url: 'https://example.com/artikkel',
      source: 'example',
      published_at: '2026-12-01T12:00:00+00:00',
    },
  ],
});
assert.equal(parsed.ok, true);

console.log('app/api/ops/topic-signals/external/route.test.ts ok');