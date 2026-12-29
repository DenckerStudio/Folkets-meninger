import assert from 'node:assert/strict';
import {
  buildSubjectMatterProfile,
  corpusBroadTokens,
  haystackMatchesSubjectMatter,
} from '@/lib/admin/research/sakssok/subject-matter';

const tinyCorpus = [
  'Motor: EU godkjenner selvkjørende system',
  'autonom kjøring i Norge',
];
assert.equal(corpusBroadTokens(tinyCorpus).has('selvkjørende'), false);

const largeTeslaCorpus = Array.from({ length: 50 }, () => 'Tesla lanserer ny modell og batteripakke');
const broad = corpusBroadTokens(largeTeslaCorpus);
assert.ok(broad.has('tesla'));

const teslaProfile = buildSubjectMatterProfile(
  'Tesla FSD godkjenning i Norge',
  largeTeslaCorpus,
);
assert.ok(
  !haystackMatchesSubjectMatter('Tesla kan levere strøm til hus når nettet er nede', teslaProfile),
);

console.log('lib/admin/research/sakssok/subject-matter.corpus-broad.test.ts: ok');