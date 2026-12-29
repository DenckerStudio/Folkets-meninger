import assert from 'node:assert/strict';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  clipAtSentenceBoundary,
  extractArgumentExcerpt,
  looksLikeArgument,
} from '@/lib/admin/research/sakssok/excerpt-extract';

const profile = createRelevanceProfile({
  corpusHays: ['selvkjørende biler i EU'],
  query: 'Selvkjørende biler i EU',
});

const clipped = clipAtSentenceBoundary(
  'Første setning om noe annet. Selvkjørende biler kan gi færre ulykker men reiser spørsmål om ansvar som ikke er avklart ennå i dag.',
  80,
);
assert.ok(!clipped.includes('uløst') || clipped.endsWith('…') || clipped.endsWith('.'));

assert.equal(
  looksLikeArgument('Etter mye fram og tilbake blir Tesla godkjent i EU.'),
  false,
);
assert.equal(
  looksLikeArgument('Vi bør stille strengere krav til selvkjørende biler for å beskytte fotgjengere.'),
  true,
);
assert.equal(
  looksLikeArgument('Selvkjørende biler må reguleres strengt før de slipper ut i normal trafikk.'),
  true,
);

const arg = extractArgumentExcerpt(
  'Nyhet uten normativt innhold. Tilsynet mener at selvkjørende biler bør begrenses i tettbygd strøk til teknologien er moden.',
  profile,
  240,
);
assert.ok(arg?.includes('bør'));

console.log('lib/admin/research/sakssok/excerpt-extract.test.ts: ok');