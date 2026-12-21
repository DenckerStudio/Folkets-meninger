import assert from 'node:assert/strict';
import {
  debattenAppearanceUpsertKey,
  parseDebattenIngestBody,
} from '@/lib/media/debatten-ingest/ops-schema';

const validAppearance = {
  politician_id: '12345',
  episode_prf_id: 'PRF123',
  episode_title: 'Debatten om skatt',
  air_date: '2026-12-01',
  topic: 'Formuesskatt',
  summary_stance: 'Politikeren mener at formuesskatten bør beholdes.',
  source_url: 'https://tv.nrk.no/program/debatten/PRF123',
};

const parsed = parseDebattenIngestBody({ appearances: [validAppearance] });
assert.equal(parsed.ok, true);

const badUrl = parseDebattenIngestBody({
  appearances: [{ ...validAppearance, source_url: 'https://www.nrk.no/nyheter/1' }],
});
assert.equal(badUrl.ok, false);

const tooMany = parseDebattenIngestBody({
  appearances: Array.from({ length: 201 }, (_, index) => ({
    ...validAppearance,
    topic: `Tema ${index}`,
  })),
});
assert.equal(tooMany.ok, false);

const withSignal = parseDebattenIngestBody({
  appearances: [validAppearance],
  signal: {
    kind: 'nrk_debatten',
    external_id: 'prf-123-formuesskatt',
    title: 'Debatten: formuesskatt',
    url: 'https://tv.nrk.no/program/debatten/PRF123',
    source: 'nrk_debatten',
    published_at: '2026-12-01T20:00:00+01:00',
  },
});
assert.equal(withSignal.ok, true);

const wrongSignalKind = parseDebattenIngestBody({
  appearances: [validAppearance],
  signal: {
    kind: 'rss_headline',
    external_id: 'x',
    title: 'Tittel',
    url: 'https://example.com/a',
    source: 'example',
    published_at: '2026-12-01T12:00:00+00:00',
  },
});
assert.equal(wrongSignalKind.ok, false);

assert.equal(
  debattenAppearanceUpsertKey({
    politician_id: '1',
    source: 'nrk_debatten',
    episode_prf_id: 'A',
    topic: 'T',
  }),
  debattenAppearanceUpsertKey({
    politician_id: '1',
    source: 'nrk_debatten',
    episode_prf_id: 'A',
    topic: 'T',
  }),
);

console.log('lib/media/debatten-ingest/ops-schema.test.ts ok');