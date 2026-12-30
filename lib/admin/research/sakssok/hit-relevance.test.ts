import assert from 'node:assert/strict';
import { englishQueriesForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  filterHitsForDossier,
  filterSourceHits,
  passesDossierSectionRelevance,
  passesLovdataDossierRelevance,
  passesStortingetDossierRelevance,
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

const randomCars: SakssokSourceHit = {
  id: '5',
  title: 'Kongressen har vedtatt forbud mot kinesiske biler',
  url: 'https://example.com/cars',
  domain: 'example.com',
  snippet: 'Import av kinesiske biler stoppes.',
  sourceType: 'media',
  publishedAt: '2025-01-01',
};

assert.ok(!passesDossierSectionRelevance(`${randomCars.title}\n${randomCars.snippet}`, profile));

const eurHit: SakssokSourceHit = {
  id: '6',
  title:
    'Commission Implementing Regulation (EU) 2022/1426 on automated driving systems',
  url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022R1426',
  domain: 'eur-lex.europa.eu',
  snippet: 'Type-approval requirements for motor vehicles with automated driving.',
  sourceType: 'eurlex',
  publishedAt: '2022-08-01',
};

const withEnglish = filterHitsForDossier([eurHit, randomCars], profile, {
  englishQueries: englishQueriesForDossierFilter([], ['automated driving type approval']),
});
assert.ok(withEnglish.some((h) => h.id === '6'));
assert.ok(!withEnglish.some((h) => h.id === '5'));

const filtered = filterHitsForDossier([relevant, migration, dogLaw, randomCars], profile);
assert.equal(filtered.length, 1);
assert.equal(filtered[0]?.id, '1');

const fossilProfile = createRelevanceProfile({
  corpusHays,
  query: 'forbud mot fossilreklame',
});
const innst120: SakssokSourceHit = {
  id: 'innst120',
  title: 'Innst. 120 S (2026-2027) - stortinget.no',
  url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-120s/',
  domain: 'stortinget.no',
  snippet: 'Du bruker en gammel nettleser.',
  sourceType: 'stortinget',
  publishedAt: null,
};
assert.equal(passesStortingetDossierRelevance(innst120, fossilProfile), false);
const stortingFiltered = filterSourceHits([innst120, migration], fossilProfile, {
  dossierMode: true,
  deferStortingetCatalog: true,
});
assert.ok(stortingFiltered.some((h) => h.id === 'innst120'));
assert.ok(!stortingFiltered.some((h) => h.id === '2'));

const irrelevantEur: SakssokSourceHit = {
  id: 'eur-irrelevant',
  title: 'Commission regulation on fishing quotas in the North Sea',
  url: 'https://eur-lex.europa.eu/fish',
  domain: 'eur-lex.europa.eu',
  snippet: 'Total allowable catches for cod and herring fisheries.',
  sourceType: 'eurlex',
  publishedAt: '2020-01-01',
};
const eurFiltered = filterSourceHits([eurHit, irrelevantEur], profile, {
  dossierMode: true,
  englishQueries: englishQueriesForDossierFilter([], ['automated driving type approval']),
  englishTerms: ['automated driving', 'type approval'],
});
assert.ok(eurFiltered.some((h) => h.id === '6'));
assert.ok(!eurFiltered.some((h) => h.id === 'eur-irrelevant'));

const eurHintOnly = filterSourceHits([eurHit], profile, {
  dossierMode: true,
  englishTerms: ['automated driving type approval'],
});
assert.equal(eurHintOnly.length, 1);

console.log('lib/admin/research/sakssok/hit-relevance.test.ts: ok');