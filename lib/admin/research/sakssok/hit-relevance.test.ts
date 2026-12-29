import assert from 'node:assert/strict';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  filterHitsForDossier,
  passesDossierSectionRelevance,
  passesLovdataDossierRelevance,
} from '@/lib/admin/research/sakssok/hit-relevance';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const problem = 'Selvkjørende biler i EU';
const corpusHays = [
  'EU godkjenner Teslas selvkjørings-system',
  'debatt om autonom kjøring i Europa',
];
const profile = createRelevanceProfile({ corpusHays, query: problem });

const relevant: SakssokSourceHit = {
  id: '1',
  title: 'Utprøving av selvkjørende kjøretøy',
  url: 'https://www.vegvesen.no/test',
  domain: 'vegvesen.no',
  snippet: 'Statens vegvesen orienterer om utprøving av selvkjørende biler.',
  sourceType: 'etat',
  publishedAt: null,
};

const migration: SakssokSourceHit = {
  id: '2',
  title: 'Innstilling om migrasjon',
  url: 'https://www.stortinget.no/migrasjon',
  domain: 'stortinget.no',
  snippet: 'Komiteens medlemmer viser til at gjennomføringen av migrasjonspolitikk krever samarbeid.',
  sourceType: 'stortinget',
  publishedAt: null,
};

const dogLaw: SakssokSourceHit = {
  id: '3',
  title: 'Lov om forsvarlig hundehold (hundeloven) · § 27 · Erstatningsansvar',
  url: 'https://lovdata.no/hund',
  domain: 'lovdata.no',
  snippet: 'Eier er erstatningsansvarlig for skade som hunden volder.',
  sourceType: 'lovdata',
  publishedAt: null,
};

assert.ok(passesDossierSectionRelevance(`${relevant.title}\n${relevant.snippet}`, profile));
assert.ok(!passesDossierSectionRelevance(`${migration.title}\n${migration.snippet}`, profile));
const selvLov: SakssokSourceHit = {
  id: '4',
  title: 'Lov om utprøving av selvkjørende kjøretøy · § 4',
  url: 'https://lovdata.no/selv',
  domain: 'lovdata.no',
  snippet: 'Tillatelse til utprøving av selvkjørende kjøretøy.',
  sourceType: 'lovdata',
  publishedAt: null,
};
assert.ok(passesLovdataDossierRelevance(selvLov, profile));
assert.ok(!passesLovdataDossierRelevance(dogLaw, profile));

const filtered = filterHitsForDossier([relevant, migration, dogLaw], profile);
assert.equal(filtered.length, 1);
assert.equal(filtered[0]?.id, '1');

console.log('lib/admin/research/sakssok/hit-relevance.test.ts: ok');