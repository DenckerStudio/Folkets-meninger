import assert from 'node:assert/strict';
import {
  fallbackArgumentProposition,
  isSearchAlreadyAQuestion,
  preserveTopicPhraseForForOrMot,
} from '@/lib/admin/research/sakssok/local-ai';

assert.equal(isSearchAlreadyAQuestion('Bør pensjonsalderen økes?'), true);
assert.equal(isSearchAlreadyAQuestion('Skal kontantstøtten avvikles'), true);
assert.equal(fallbackArgumentProposition('Bør pensjonsalderen økes?'), 'Bør pensjonsalderen økes?');
assert.equal(
  fallbackArgumentProposition('Skal NAV-kutt godtas'),
  'Skal NAV-kutt godtas?',
);

assert.equal(
  preserveTopicPhraseForForOrMot('Tesla FSD godkjenning i Norge'),
  'Tesla FSD godkjenning i Norge',
);
assert.equal(preserveTopicPhraseForForOrMot('EU-regler for biler'), 'EU-regler for biler');
assert.equal(preserveTopicPhraseForForOrMot('bompenger'), 'bompenger');

assert.match(
  fallbackArgumentProposition('Tesla FSD godkjenning i Norge'),
  /Tesla FSD godkjenning i Norge/,
);
assert.doesNotMatch(
  fallbackArgumentProposition('Tesla FSD godkjenning i Norge'),
  /tesla fsd/,
);
assert.equal(
  fallbackArgumentProposition('Er EU klar for selvkjørende biler?'),
  'Er EU klar for selvkjørende biler?',
);

console.log('lib/admin/research/sakssok/fallback-proposition.test.ts: ok');