import assert from 'node:assert/strict';
import {
  threadPartHasRepeatedSentences,
  threadPartLooksLikeTitleOnly,
  threadPartSubstantiallyRepeatsEarlier,
} from '@/lib/admin/publishing-studio/some-motor/thread-part-guard';

assert.equal(
  threadPartLooksLikeTitleOnly('Representantforslag om å forby jakt på ekorn', 'Representantforslag om å forby jakt på ekorn'),
  true,
);
assert.equal(
  threadPartLooksLikeTitleOnly(
    'MDG-representanter foreslår et forbud mot reklame for fossil energi, fossildrevne biler, cruise- og flyreiser.',
  ),
  false,
);
assert.equal(
  threadPartLooksLikeTitleOnly('Stortinget skal behandle saken 7. januar 2027.'),
  false,
);

const part1 =
  'MDG-representanter foreslår at ekorn tas ut av listen over jaktbare arter. Komiteen tilrår endring innen 1. april 2028.';
const part2Repeat =
  'Representantforslag om å forby jakt på ekorn MDG-representanter foreslår at ekorn tas ut av listen over jaktbare arter.';
assert.equal(threadPartSubstantiallyRepeatsEarlier(part2Repeat, [part1], 'Representantforslag om å forby jakt på ekorn'), true);

const part2New = 'Stortinget skal behandle saken 7. januar 2027. Energi- og miljøkomiteen har frist for innspill.';
assert.equal(threadPartSubstantiallyRepeatsEarlier(part2New, [part1]), false);

assert.equal(
  threadPartHasRepeatedSentences(
    'Helse- og omsorgskomiteen har skriftlig høring med frist 7. januar 2027. Helse- og omsorgskomiteen har skriftlig høring med frist 7. januar 2027.',
  ),
  true,
);

console.log('lib/admin/publishing-studio/some-motor/thread-part-guard.test.ts: ok');