import assert from 'node:assert/strict';
import { renderHoringUtkastPdfHtml } from '@/lib/pdf/templates/horing-utkast';

const html = renderHoringUtkastPdfHtml({
  hearingTitle: 'Høring om skatt',
  hearingReference: 'Finanskomiteen',
  sakReference: 'Prop. 1',
  deadlineLabel: '15. januar 2027',
  senderName: 'Ola Nordmann',
  body: 'Mitt innspill.\n\nAndre avsnitt.',
  sourceUrl: 'https://www.folkets-meninger.no/dashboard/horinger/1',
  generatedDateLabel: '23. desember 2026',
});

assert.match(html, /Innspillsfrist/);
assert.match(html, /Avsender/);
assert.match(html, /Andre avsnitt/);
assert.doesNotMatch(html, /<script/i);

console.log('lib/pdf/templates/horing-utkast.test.ts: ok');