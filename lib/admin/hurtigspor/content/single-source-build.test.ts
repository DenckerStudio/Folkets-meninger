import assert from 'node:assert/strict';
import { buildHurtigsporContentFromSingleSource } from '@/lib/admin/hurtigspor/content/single-source-build';
import type { HurtigsporSourceDocument } from '@/lib/admin/hurtigspor/types';

const doc: HurtigsporSourceDocument = {
  schema: 'fm-hurtigspor-source-v1',
  sourceKind: 'regjeringen_rss',
  sourceUrl: 'https://www.regjeringen.no/no/aktuelt/test/id1/',
  title: 'Testlov i kraft',
  bodyText:
    'Eksempeldepartementet melder at Stortinget har vedtatt endringene i eksempelloven.\n\n15. mars 2027 trer i kraft endringene i eksempelloven som Stortinget vedtok i desember.\n\nEndringene gjelder saksbehandling i Statens eksempeltilsyn.',
  publishedAtIso: null,
  detectedAtIso: '2026-01-01T00:00:00.000Z',
  eventKind: 'lov_ikrafttredelse',
  facts: {
    ikraftDato: '15. mars 2027',
    actor: 'regjering',
    voteResult: null,
    lawRef: 'eksempelloven',
    stortingSakId: null,
  },
};

const built = buildHurtigsporContentFromSingleSource(doc);
assert.equal(built.ok, true);
if (built.ok) {
  assert.match(built.content.blogBodyMd, /15\. mars 2027/);
  assert.ok(built.content.blogBodyMd.includes(doc.sourceUrl));
}

console.log('lib/admin/hurtigspor/content/single-source-build.test.ts: ok');