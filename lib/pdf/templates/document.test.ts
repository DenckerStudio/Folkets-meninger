import assert from 'node:assert/strict';
import { wrapPdfDocument } from '@/lib/pdf/templates/document';
import { formatLongDate } from '@/lib/format/date';

const html = wrapPdfDocument('<main><p>Hei</p></main>', {
  title: 'Test «sak»',
  sourceLabel: 'https://www.folkets-meninger.no/dashboard/sak/1',
  sourceUrl: 'https://www.folkets-meninger.no/dashboard/sak/1',
  generatedDateLabel: formatLongDate('2026-12-23'),
});

assert.match(html, /@page\s*\{\s*size:\s*A4/);
assert.match(html, /Folkets Meninger/);
assert.match(html, /23\.\s*desember\s*2026/i);
assert.doesNotMatch(html, /i går|dager siden/i);
assert.doesNotMatch(html, /<script/i);

console.log('lib/pdf/templates/document.test.ts: ok');