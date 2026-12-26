import assert from 'node:assert/strict';
import { runSomeMotorEditorialGuard } from '@/lib/admin/publishing-studio/some-motor/editorial-guard';

const corpus = 'Sak 12345\n2026-12-20\n45 %';

assert.equal(
  runSomeMotorEditorialGuard({
    postText: 'Stortingssaken 12345 — les mer',
    sourceCorpus: corpus,
  }).ok,
  true,
);

const badDate = runSomeMotorEditorialGuard({
  postText: 'Noe skjedde 1999-01-01',
  sourceCorpus: corpus,
});
assert.equal(badDate.ok, false);

const reddit = runSomeMotorEditorialGuard({
  postText: 'Se reddit-tråden',
  sourceCorpus: corpus,
});
assert.equal(reddit.ok, false);

console.log('lib/admin/publishing-studio/some-motor/editorial-guard.test.ts: ok');