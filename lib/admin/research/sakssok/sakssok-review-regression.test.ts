import assert from 'node:assert/strict';
import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import {
  isBareTitleArgument,
  isCaseTitleOrFragmentArgument,
  isNonEvaluativeArgumentQuote,
  argumentQuoteDedupeKey,
} from '@/lib/admin/research/sakssok/argument-quote';
import { extractIsoDateFromNorwegianDocumentText } from '@/lib/admin/research/sakssok/document-date';
import { propositionAnchoredInSearch } from '@/lib/admin/research/sakssok/proposition-anchor';
import { extractStortingetReferatDebateText } from '@/lib/admin/research/sakssok/stortinget-referat';
import { buildExtractedArgumentsFromLlmRows } from '@/lib/admin/research/sakssok/local-ai';

const REFERAT_AGENDA_FILL = 'Representantforslag fra stortingsrepresentantene om noe annet. '.repeat(
  800,
);
const REFERAT_BODY =
  REFERAT_AGENDA_FILL +
  '\nDebatt\nOla Nordmann (Ap): Jeg mener bompengene på Sollihøgda er for høye og bør senkes.\n' +
  'Kari Klev (H): Vi er imot å fjerne bomstasjonen helt fordi det svekker veikvaliteten.\n';

const BOMPENGER_CASE_TITLE =
  'Representantforslag fra stortingsrepresentantene Aasmund Aukrust og Marie Nordnes m.fl. om bostedsfritak for bompenger på Sollihøgda';
const BOMPENGER_FRAGMENT = 'om bostedsfritak for bompenger på Sollihøgda';

const MELD_ST_BACKGROUND =
  'I Meld. St. 25 (2014-2015) la Samferdselsdepartementet frem en veipakke, og varslet den daværende regjeringen en bompengereform. Den 16. mars 2022 ble det holdt høring.';

assert.equal(isCaseTitleOrFragmentArgument(BOMPENGER_CASE_TITLE), true);
assert.equal(isCaseTitleOrFragmentArgument(BOMPENGER_FRAGMENT), true);
assert.equal(
  isBareTitleArgument(BOMPENGER_CASE_TITLE, 'Referat', REFERAT_BODY),
  true,
);

assert.equal(isNonEvaluativeArgumentQuote(MELD_ST_BACKGROUND), true);

assert.equal(
  propositionAnchoredInSearch(
    'Bør det innføres et forbud mot reklame for fossil energi?',
    'fossilreklame',
  ),
  true,
);
assert.equal(
  propositionAnchoredInSearch('Bør tunge lastebiler slippe bompenger?', 'bompenger'),
  false,
);

assert.equal(
  extractIsoDateFromNorwegianDocumentText(
    'Rapport datert 15. desember 2022. Tidligere møte 16. mars 2022 ble nevnt.',
  ),
  null,
);
assert.equal(
  extractIsoDateFromNorwegianDocumentText(
    'Oslo, i energi- og miljøkomiteen, den 15. desember 2026 Mani Hussaini',
  ),
  '2026-12-15',
);

assert.equal(
  decodeHtmlEntities('A&ndash;B &times; C &laquo;tekst&raquo; &copy; &eacute; &larr; &rarr;'),
  'A–B × C «tekst» © é ← →',
);

const debate = extractStortingetReferatDebateText(REFERAT_BODY);
assert.ok(debate.hasDebate);
assert.ok(debate.text.includes('Jeg mener bompengene'));
assert.equal(debate.text.includes(BOMPENGER_CASE_TITLE), false);

const dedupeRows = buildExtractedArgumentsFromLlmRows(
  [
    { quote: 'Flertallet mener at bompenger er nødvendig for å finansiere veiprosjekter.', stance: 'for' },
    {
      quote: 'Flertallet mener at bompenger er nødvendig for å finansiere veiprosjekter. ',
      stance: 'for',
    },
  ],
  'Flertallet mener at bompenger er nødvendig for å finansiere veiprosjekter. '.repeat(2),
  { title: 'Innst' },
);
assert.equal(dedupeRows.length, 1);
assert.equal(
  argumentQuoteDedupeKey('Flertallet mener.'),
  argumentQuoteDedupeKey('flertallet  mener.'),
);

console.log('lib/admin/research/sakssok/sakssok-review-regression.test.ts: ok');