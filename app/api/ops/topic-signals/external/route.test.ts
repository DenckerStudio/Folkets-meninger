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

const stortingetSak = parseTopicExternalSignalsBatchBody({
  items: [
    {
      kind: 'stortinget_sak',
      external_id: 'sak-1',
      title: 'Innstilling om skatt',
      url: 'https://www.stortinget.no/saker/1',
      source: 'stortinget',
      published_at: '2026-12-01T12:00:00+00:00',
    },
  ],
});
assert.equal(stortingetSak.ok, true);

const nrkDebatten = parseTopicExternalSignalsBatchBody({
  items: [
    {
      kind: 'nrk_debatten',
      external_id: 'prf-1-tema',
      title: 'Debatten: tema',
      url: 'https://tv.nrk.no/program/debatten/PRF1',
      source: 'nrk_debatten',
      published_at: '2026-12-01T20:00:00+01:00',
    },
  ],
});
assert.equal(nrkDebatten.ok, true);

console.log('app/api/ops/topic-signals/external/route.test.ts ok');