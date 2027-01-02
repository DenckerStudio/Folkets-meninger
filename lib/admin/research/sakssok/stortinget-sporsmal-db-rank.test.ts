import assert from 'node:assert/strict';
import { distinctiveSearchTerms } from '@/lib/admin/research/sakssok/distinctive-query-terms';
import { sporsmalSearchTerms } from '@/lib/admin/research/sakssok/stortinget-sporsmal-search';
import {
  rankSporsmalDatabaseRows,
  type SporsmalDbRow,
} from '@/lib/admin/research/sakssok/stortinget-sporsmal-db-rank';

const teslaQuery = 'Tesla FSD godkjenning i Norge';
const distinctive = distinctiveSearchTerms(sporsmalSearchTerms(teslaQuery, ''));
assert.ok(distinctive.includes('tesla'));
assert.ok(distinctive.includes('fsd'));
assert.ok(!distinctive.includes('norge'));
assert.ok(!distinctive.includes('godkjenning'));

const FIXTURE: SporsmalDbRow[] = [
  {
    id: 127642,
    title: 'Dokument nr. 15:116 (2026–2027) Skriftlig spørsmål fra Trond Ersfjord',
    question_text:
      'Spør statsråden om utrulling av Tesla FSD og godkjenning av selvkjørende funksjoner for Tesla på norske veier.',
    answer_text: 'Regjeringen følger utviklingen av FSD og Tesla sin typegodkjenning nøye.',
    datert_dato: '2026-10-16',
  },
  {
    id: 900_001,
    title: 'Skriftlig spørsmål om Stortingets lovverk',
    question_text:
      'Representanten spør om generell oppfølging av norske lover og EØS-regler uten omtale av bil eller teknologi.',
    answer_text: 'Departementet jobber med ordinær lovforberedelse.',
    datert_dato: '2026-01-29',
  },
  {
    id: 900_002,
    title: 'Nytt spørsmål om veiprosjekter',
    question_text: 'Spørsmål om bompenger og finansiering av riksveier i Østlandet.',
    answer_text: null,
    datert_dato: '2026-01-30',
  },
];

const ranked = rankSporsmalDatabaseRows(FIXTURE, teslaQuery, 6);
assert.equal(ranked[0]?.id, 127642);
assert.equal(ranked.length, 1);

console.log('stortinget-sporsmal-db-rank.test.ts: ok');