import assert from 'node:assert/strict';
import { decodeByteaFromPostgrest, encodeByteaForPostgrest } from '@/lib/tts/bytea';

const sample = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0xff, 0x00]);
const encoded = encodeByteaForPostgrest(sample);

assert.equal(encoded, '\\x52494646ff00');

const roundtrip = decodeByteaFromPostgrest(encoded);
assert.ok(roundtrip);
assert.deepEqual(roundtrip, sample);

assert.deepEqual(decodeByteaFromPostgrest('52494646ff00'), sample);

console.log('lib/tts/bytea.test.ts: ok');