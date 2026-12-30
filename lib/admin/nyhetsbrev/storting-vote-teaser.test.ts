import assert from 'node:assert/strict';
import { formatStortingVoteTeaser } from '@/lib/admin/nyhetsbrev/storting-vote-teaser';

const teaser = formatStortingVoteTeaser({
  id: 1,
  kortvedtak: 'Forslaget ble vedtatt med 72 stemmer for og 29 mot.',
});
assert.ok(teaser?.includes('72'));

const none = formatStortingVoteTeaser({ id: 2, kortvedtak: 'Saken sendes til komité.' });
assert.equal(none, null);

console.log('lib/admin/nyhetsbrev/storting-vote-teaser.test.ts: ok');