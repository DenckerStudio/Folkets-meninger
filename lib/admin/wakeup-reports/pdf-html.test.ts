import assert from 'node:assert/strict';
import { buildWakeupReportPdfHtml } from '@/lib/admin/wakeup-reports/pdf-html';

const html = buildWakeupReportPdfHtml({
  id: 'id-1',
  requestId: 'req',
  researchTopicId: 'topic',
  tema: 'Test <tema>',
  standpunkt: 'Ja',
  omfang: {},
  argumenterFor: ['A'],
  argumenterMot: [],
  lovhenvisning: null,
  finnesHoringSakAvstemning: null,
  etikett: null,
  seriousnessScore: 50,
  webhookDispatchedAt: null,
  updatedAt: new Date().toISOString(),
  topicHref: '/topic',
  detailHref: '/detail',
});

assert.match(html, /Test &lt;tema&gt;/);
assert.match(html, /Gotenberg|vekkerklokke/i);

console.log('lib/admin/wakeup-reports/pdf-html.test.ts: ok');