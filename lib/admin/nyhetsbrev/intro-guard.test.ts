import assert from 'node:assert/strict';
import { guardNyhetsbrevIntroText } from '@/lib/admin/nyhetsbrev/intro-guard';

const stats = {
  newUsers: 10,
  votesCast: 50,
  windowStartIso: '2026-12-19T07:00:00.000Z',
  windowEndIso: '2026-12-26T07:00:00.000Z',
};

const ok = guardNyhetsbrevIntroText({
  text: 'Ti nye brukere og aktivitet i appen.',
  stats,
  allowedNumbers: [],
});
assert.equal(ok.ok, true);

const relative = guardNyhetsbrevIntroText({
  text: 'Mye skjedde denne uken.',
  stats,
  allowedNumbers: [],
});
assert.equal(relative.ok, false);

console.log('lib/admin/nyhetsbrev/intro-guard.test.ts: ok');