import assert from 'node:assert/strict';
import { buildWakeupReportPdfHtml } from '@/lib/admin/wakeup-reports/pdf-html';

const html = buildWakeupReportPdfHtml({
  id: 'id-1',
  requestId: 'req',
  researchTopicId: 'topic',
  tema: 'Test <tema>',
  standpunkt: 'Ja',
  omfang: { antall_kommentarer: 12, poeng: 99 },
  lovhenvisning: { tekst: 'Lov om eksempel § 1', usikker: false },
  argumenterFor: ['A'],
  argumenterMot: [],
  finnesHoringSakAvstemning: {
    finnes: true,
    treff: [{ type: 'sak', id: 'abc', url: 'https://www.folkets-meninger.no/sak/abc' }],
  },
  etikett: null,
  seriousnessScore: 50,
  webhookDispatchedAt: null,
  updatedAt: new Date().toISOString(),
  topicHref: '/topic',
  detailHref: '/detail',
});

assert.match(html, /Test &lt;tema&gt;/);
assert.match(html, /Lovhenvisning/);
assert.match(html, /12 kommentarer/);
assert.match(html, /vekkerklokke/i);

console.log('lib/admin/wakeup-reports/pdf-html.test.ts: ok');