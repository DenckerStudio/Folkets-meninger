import assert from 'node:assert/strict';
import {
  extractIsoDateFromNorwegianDocumentText,
  parseStortingetDocumentDateFromHtml,
} from '@/lib/admin/research/sakssok/document-date';
import { resolveHitIsoDate } from '@/lib/admin/research/sakssok/source-dates';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

assert.equal(
  parseStortingetDocumentDateFromHtml(
    `<meta name='strtngt_dokument_dato' content='2026-12-15'/>`,
  ),
  '2026-12-15',
);

assert.equal(
  extractIsoDateFromNorwegianDocumentText(
    'Oslo, i energi- og miljøkomiteen, den 15. desember 2026 Mani Hussaini',
  ),
  '2026-12-15',
);

const innstHit: SakssokSourceHit = {
  id: 't',
  title: 'Innst. 120 S',
  url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2026-2027/inns-202627-120s/',
  domain: 'stortinget.no',
  snippet: '',
  publishedAt: null,
  sourceType: 'stortinget',
};

assert.equal(
  resolveHitIsoDate(innstHit, {
    bodyText: 'Komiteen, den 15. desember 2026, rår Stortinget til å avvise forslaget.',
  }),
  '2026-12-15',
);

assert.equal(
  extractIsoDateFromNorwegianDocumentText(
    'Rapport datert 15. desember 2022. Møte 16. mars 2022 ble nevnt i teksten.',
  ),
  null,
);

console.log('lib/admin/research/sakssok/document-date.test.ts: ok');