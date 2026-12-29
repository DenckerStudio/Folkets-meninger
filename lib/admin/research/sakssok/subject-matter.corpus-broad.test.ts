import assert from 'node:assert/strict';
import {
  buildSubjectMatterProfile,
  corpusBroadTokens,
  haystackMatchesSubjectMatter,
} from '@/lib/admin/research/sakssok/subject-matter';

const corpus = Array.from({ length: 50 }, () => 'Tesla lanserer ny modell og batteripakke');
const broad = corpusBroadTokens(corpus, ['tesla', 'fsd', 'godkjenning']);
assert.ok(broad.has('tesla'));

const teslaProfile = buildSubjectMatterProfile('Tesla FSD godkjenning i Norge', corpus);
assert.ok(
  !haystackMatchesSubjectMatter('Tesla kan levere strøm til hus når nettet er nede', teslaProfile),
);
assert.ok(
  haystackMatchesSubjectMatter(
    'Transportstyret vurderer FSD-godkjenning for Tesla på norske veier',
    teslaProfile,
  ),
);

console.log('lib/admin/research/sakssok/subject-matter.corpus-broad.test.ts: ok');