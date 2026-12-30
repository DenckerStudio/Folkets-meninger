import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  filterSourceHits,
  filterStortingetPublicationsAfterEnrich,
  passesStortingetDossierRelevance,
  passesStortingetFetchedBodyRelevance,
  stortingetPublicationNeedsDeferredRelevance,
} from '@/lib/admin/research/sakssok/hit-relevance';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) =>
  decodeHtmlEntities(readFileSync(join(__dirname, 'fixtures/live-fetch', name), 'utf8'));

const fossilProfile = createRelevanceProfile({
  corpusHays: [],
  query: 'forbud mot fossilreklame',
});
const bompengerProfile = createRelevanceProfile({
  corpusHays: [],
  query: 'bompenger',
});

const INNST_120_URL =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-120s/';
const DOK8_12_URL =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-012s/';
const INNST_240_URL =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-240s/';
const DOK8_99_URL =
  'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-099s/';

const innst120Pre: SakssokSourceHit = {
  id: 'innst120-pre',
  title: 'Innst. 120 S (2026-2027) - stortinget.no',
  url: INNST_120_URL,
  domain: 'stortinget.no',
  snippet: 'Du bruker en gammel nettleser.',
  sourceType: 'stortinget',
  publishedAt: null,
};

const dok8WebPre: SakssokSourceHit = {
  id: 'dok8-web-pre',
  title: 'Dokument 8:12 S (2026-2027) - stortinget.no',
  url: DOK8_12_URL,
  domain: 'stortinget.no',
  snippet: 'Du bruker en gammel nettleser.',
  sourceType: 'web',
  publishedAt: null,
};

assert.equal(passesStortingetDossierRelevance(innst120Pre, fossilProfile), false);
assert.equal(stortingetPublicationNeedsDeferredRelevance(innst120Pre), true);
assert.equal(stortingetPublicationNeedsDeferredRelevance(dok8WebPre), true);

const preFiltered = filterSourceHits(
  [innst120Pre, dok8WebPre],
  fossilProfile,
  { dossierMode: true, deferStortingetCatalog: true },
);
assert.equal(preFiltered.length, 2);

const innst120Body = fixture('innst120-all.txt');
const dok8Body = fixture('dok8-default.txt');

const innst120Enriched: SakssokSourceHit = { ...innst120Pre, bodyText: innst120Body };
const dok8Enriched: SakssokSourceHit = { ...dok8WebPre, bodyText: dok8Body };

assert.ok(passesStortingetDossierRelevance(innst120Enriched, fossilProfile));
assert.ok(passesStortingetDossierRelevance(dok8Enriched, fossilProfile));

const fossilPost = filterStortingetPublicationsAfterEnrich(
  [innst120Enriched, dok8Enriched],
  fossilProfile,
);
assert.equal(fossilPost.length, 2);

const offTopicBompenger: SakssokSourceHit = {
  id: 'innst240',
  title: 'Innst. 240 S (2026-2027) - stortinget.no',
  url: INNST_240_URL,
  domain: 'stortinget.no',
  snippet: 'Du bruker en gammel nettleser.',
  bodyText:
    'Komiteens merknader Flertallet mener at bompenger er nødvendig for å finansiere veiprosjekter. Motstanderne advarer mot høyere kostnader for pendlere.',
  sourceType: 'stortinget',
  publishedAt: null,
};

const offTopicPensjon: SakssokSourceHit = {
  id: 'dok899',
  title: 'Dokument 8:99 S (2026-2027) - stortinget.no',
  url: DOK8_99_URL,
  domain: 'stortinget.no',
  snippet: 'Du bruker en gammel nettleser.',
  bodyText:
    'Bakgrunn Stortinget ber regjeringen legge fram forslag om endret pensjonsalder og større fleksibilitet i når man kan ta ut alderspensjon.',
  sourceType: 'stortinget',
  publishedAt: null,
};

assert.ok(!passesStortingetDossierRelevance(offTopicBompenger, fossilProfile));
assert.ok(!passesStortingetDossierRelevance(offTopicPensjon, fossilProfile));

const fossilDistractors = filterStortingetPublicationsAfterEnrich(
  [innst120Enriched, offTopicBompenger, offTopicPensjon],
  fossilProfile,
);
assert.deepEqual(
  fossilDistractors.map((h) => h.id),
  ['innst120-pre'],
);

assert.ok(!passesStortingetDossierRelevance(innst120Enriched, bompengerProfile));
assert.ok(passesStortingetDossierRelevance(offTopicBompenger, bompengerProfile));

const bompengerKept = filterStortingetPublicationsAfterEnrich(
  [innst120Enriched, offTopicBompenger],
  bompengerProfile,
);
assert.deepEqual(
  bompengerKept.map((h) => h.id),
  ['innst240'],
);

const ulvProfile = createRelevanceProfile({
  corpusHays: [],
  query: 'ulvejakt',
});

const innst115Ulve: SakssokSourceHit = {
  id: 'innst115s',
  title: 'Innst. 115 S (2026-2027) - stortinget.no',
  url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-115s/',
  domain: 'stortinget.no',
  snippet: 'Du bruker en gammel nettleser.',
  bodyText: `Komiteen viser til lovforslag 343 L og 436 L om rovvilt og ulv.
Flertallet mener lisensfelling og begrenset ulvejakt er nødvendig for å beskytte tamrein og sau.
Ulvebestanden har økt, og flere grupper peker på konflikter mellom ulv og næringsinteresser.
Mindretallet vil styrke vernet av ulv og redusere kvoten for felte ulver i utmark.`,
  sourceType: 'stortinget',
  publishedAt: null,
};

assert.ok(passesStortingetFetchedBodyRelevance(innst115Ulve.bodyText!, ulvProfile));
assert.ok(passesStortingetDossierRelevance(innst115Ulve, ulvProfile));

const ulvKept = filterStortingetPublicationsAfterEnrich(
  [innst115Ulve, offTopicPensjon],
  ulvProfile,
);
assert.deepEqual(
  ulvKept.map((h) => h.id),
  ['innst115s'],
);

const ulvStemOnlyBody =
  `${'Lovforslag 343 L og 436 L om rovvilt og forvaltning. '.repeat(12)}` +
  'Lisensfelling av ulv i Hedmark og Trøndelag. Bestandsmål for ulv i norsk utmark. '.repeat(
    6,
  );
const innst115Stem: SakssokSourceHit = {
  ...innst115Ulve,
  id: 'innst115s-stem',
  bodyText: ulvStemOnlyBody,
};
assert.ok(!ulvStemOnlyBody.includes('ulvejakt'));
assert.ok(passesStortingetFetchedBodyRelevance(ulvStemOnlyBody, ulvProfile));
assert.ok(passesStortingetDossierRelevance(innst115Stem, ulvProfile));

console.log('lib/admin/research/sakssok/hit-relevance.live3-storting.test.ts: ok');