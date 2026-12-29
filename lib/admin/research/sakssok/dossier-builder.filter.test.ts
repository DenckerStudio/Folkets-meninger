import assert from 'node:assert/strict';
import { buildDossierFromHits } from '@/lib/admin/research/sakssok/dossier-builder';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const problem = 'Selvkjørende biler i EU';
const profile = createRelevanceProfile({
  corpusHays: ['Motor: EU godkjenner selvkjørende system', 'autonom kjøring'],
  query: problem,
});

const hits: SakssokSourceHit[] = [
  {
    id: 'lov',
    title: 'Lov om utprøving av selvkjørende kjøretøy · § 4',
    url: 'https://lovdata.no/selvkjor',
    domain: 'lovdata.no',
    snippet: '§ 4 Tillatelse til utprøving av selvkjørende kjøretøy på veg.',
    publishedAt: '2018-07-20',
    sourceType: 'lovdata',
    bodyText: '§ 4 Tillatelse til utprøving av selvkjørende kjøretøy på veg.',
  },
  {
    id: 'noise-lov',
    title: 'Lov om forsvarlig hundehold · § 27 · Erstatningsansvar',
    url: 'https://lovdata.no/hund',
    domain: 'lovdata.no',
    snippet: 'Erstatningsansvar for skade hund forårsaker.',
    publishedAt: '2026-07-01',
    sourceType: 'lovdata',
    bodyText: 'Erstatningsansvar for skade hund forårsaker.',
  },
  {
    id: 'st',
    title: 'Migrasjon',
    url: 'https://www.stortinget.no/mig',
    domain: 'stortinget.no',
    snippet: 'Disse medlemmer viser til migrasjonspolitikk i Schengen.',
    sourceType: 'stortinget',
    publishedAt: null,
  },
];

async function run() {
  const dossier = await buildDossierFromHits({
    problemStatement: problem,
    hits,
    relevanceProfile: profile,
  });

  assert.ok(dossier.regulation?.reference.includes('selvkjørende'));
  assert.equal(
    dossier.timeline.some((t) => t.label.toLowerCase().includes('hunde')),
    false,
  );
  assert.equal(dossier.positions.length, 0);

  console.log('lib/admin/research/sakssok/dossier-builder.filter.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});