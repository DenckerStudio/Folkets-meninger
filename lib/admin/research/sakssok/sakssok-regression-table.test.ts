import assert from 'node:assert/strict';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  filterHitsForDossier,
  passesDossierSectionRelevance,
} from '@/lib/admin/research/sakssok/hit-relevance';
import {
  haystackMatchesEurLexEnglishQuery,
  haystackMatchesSubjectMatter,
} from '@/lib/admin/research/sakssok/subject-matter';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

type Row = {
  topic: string;
  title: string;
  expectRelevant: boolean;
};

const CORPUS = Array.from({ length: 40 }, (_, i) => `Artikkel ${i} om helt andre temaer enn spørsmålet`);

function profileFor(topic: string) {
  return createRelevanceProfile({ corpusHays: CORPUS, query: topic });
}

function mediaHit(title: string, id: string): SakssokSourceHit {
  return {
    id,
    title,
    url: `https://example.com/${id}`,
    domain: 'example.com',
    snippet: title,
    sourceType: 'media',
    publishedAt: '2025-01-01',
  };
}

const ROWS: Row[] = [
  {
    topic: 'Selvkjørende biler i EU',
    title: 'EU godkjenner utprøving av selvkjørende kjøretøy',
    expectRelevant: true,
  },
  {
    topic: 'Selvkjørende biler i EU',
    title: 'Tilbakekaller 1,3 mill. biler etter defekt',
    expectRelevant: false,
  },
  {
    topic: 'Tesla FSD godkjenning i Norge',
    title: 'EU godkjenner Teslas FSD-system for utprøving',
    expectRelevant: true,
  },
  {
    topic: 'Tesla FSD godkjenning i Norge',
    title: 'Nye krav til tekniske godkjenning av heiser',
    expectRelevant: false,
  },
  {
    topic: 'forbud mot fossilreklame',
    title: 'Reklameforbud for fossil energi vedtatt i kommunen',
    expectRelevant: true,
  },
  {
    topic: 'forbud mot fossilreklame',
    title: 'Oljeindustrien øker investeringene',
    expectRelevant: false,
  },
  {
    topic: 'pensjonsalder',
    title: 'Regjeringen vil heve pensjonsalderen til 70 år',
    expectRelevant: true,
  },
  {
    topic: 'pensjonsalder',
    title: '12 spådommer for økonomien i 2026',
    expectRelevant: false,
  },
  {
    topic: 'kontantstøtte',
    title: 'Foreldre krever høyere kontantstøtte',
    expectRelevant: true,
  },
  {
    topic: 'kontantstøtte',
    title: 'Skattefunn ordningen utvides',
    expectRelevant: false,
  },
  {
    topic: 'bompenger',
    title: 'Stortinget debatterer økte bompenger i Oslo',
    expectRelevant: true,
  },
  {
    topic: 'bompenger',
    title: 'Film om biler og kjærlighet på kino',
    expectRelevant: false,
  },
];

for (const row of ROWS) {
  const profile = profileFor(row.topic);
  const hay = row.title;
  const ok = passesDossierSectionRelevance(hay, profile);
  assert.equal(
    ok,
    row.expectRelevant,
    `topic=${row.topic} title=${row.title}`,
  );
}

const euProfile = profileFor('Selvkjørende biler i EU');
function eurHit(title: string, id: string): SakssokSourceHit {
  return {
    id,
    title,
    url: `https://eur-lex.europa.eu/${id}`,
    domain: 'eur-lex.europa.eu',
    snippet: title,
    sourceType: 'eurlex',
    publishedAt: '2022-01-01',
  };
}

const autoOk = filterHitsForDossier(
  [
    eurHit(
      'Commission Implementing Regulation on automated driving type approval',
      'eur-auto',
    ),
  ],
  euProfile,
  { englishQueries: ['automated driving type approval'] },
);
assert.equal(autoOk.length, 1);

const emissionsReject = filterHitsForDossier(
  [
    eurHit(
      'Regulation on CO2 emissions from agricultural tractors type approval',
      'eur-tractors',
    ),
  ],
  euProfile,
  { englishQueries: ['automated driving type approval'] },
);
assert.equal(emissionsReject.length, 0);

assert.equal(
  haystackMatchesEurLexEnglishQuery(
    'CO2 emissions from agricultural tractors',
    'automated driving type approval',
  ),
  false,
);

const teslaProfile = profileFor('Tesla FSD godkjenning i Norge');
assert.equal(
  haystackMatchesSubjectMatter(
    'Tesla kan levere strøm til hus når nettet er nede',
    teslaProfile.subjectMatter,
  ),
  false,
);

console.log('lib/admin/research/sakssok/sakssok-regression-table.test.ts: ok');