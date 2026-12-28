import assert from 'node:assert/strict';
import { buildUnavailableInteressePayload } from '@/lib/admin/oppfanget/interesse-signaler/service';

const unavailable = buildUnavailableInteressePayload();
assert.equal(unavailable.unavailable, true);
assert.equal(unavailable.latestRun, null);
assert.equal(unavailable.stale, false);
assert.equal(unavailable.emptyTable, false);

console.log('lib/admin/oppfanget/interesse-signaler/service.test.ts: ok');