import assert from 'node:assert/strict';
import { buildPartyAndInstitutionCorpusSupplement } from '@/lib/blog/post-update-votering-corpus-supplement';

const mdg = buildPartyAndInstitutionCorpusSupplement([
  'votering_tema: Forslag nr. 4 på vegne av MDG.',
]);
assert.match(mdg, /Miljøpartiet De Grønne/i);

const komite = buildPartyAndInstitutionCorpusSupplement([
  'Stortinget har behandlet innstilling fra familie- og kulturkomiteen om lotteri.',
]);
assert.match(komite, /familie- og kulturkomiteen/i);

console.log('post-update-votering-corpus-supplement.test.ts: ok');