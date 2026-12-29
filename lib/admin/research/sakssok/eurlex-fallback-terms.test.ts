import assert from 'node:assert/strict';
import { buildEurLexFallbackQuery } from '@/lib/admin/research/sakssok/eurlex-fallback-terms';

assert.match(
  buildEurLexFallbackQuery('Selvkjørende biler i EU', {
    norwegianTerms: [],
    lawTitles: [],
    englishTerms: [],
  }) ?? '',
  /automated driving/i,
);

assert.equal(
  buildEurLexFallbackQuery('pensjonsalder', {
    norwegianTerms: [],
    lawTitles: [],
    englishTerms: ['retirement age'],
  }),
  'retirement age',
);

console.log('lib/admin/research/sakssok/eurlex-fallback-terms.test.ts: ok');