import assert from 'node:assert/strict';
import {
  buildSubjectMatterProfile,
  haystackMatchesSubjectMatter,
} from '@/lib/admin/research/sakssok/subject-matter';

const selv = buildSubjectMatterProfile('Selvkjørende biler i EU');
assert.ok(
  haystackMatchesSubjectMatter(
    'EU godkjenner utprøving av selvkjørende kjøretøy på motorvei',
    selv,
  ),
);
assert.ok(
  !haystackMatchesSubjectMatter('Tilbakekaller 1,3 mill. biler etter defekt', selv),
);

const fossil = buildSubjectMatterProfile('forbud mot fossilreklame');
assert.ok(
  haystackMatchesSubjectMatter('Reklameforbud for fossil energi vedtatt i kommunen', fossil),
);

console.log('lib/admin/research/sakssok/subject-matter.test.ts: ok');