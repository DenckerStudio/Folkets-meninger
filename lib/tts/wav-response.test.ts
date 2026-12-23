import assert from 'node:assert/strict';
import { buildWavAudioResponse, parseWavByteRange } from '@/lib/tts/wav-response';

const audio = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

assert.deepEqual(parseWavByteRange(null, 10), { kind: 'full' });
assert.deepEqual(parseWavByteRange('bytes=2-5', 10), { kind: 'partial', start: 2, end: 5 });
assert.deepEqual(parseWavByteRange('bytes=8-', 10), { kind: 'partial', start: 8, end: 9 });
assert.deepEqual(parseWavByteRange('bytes=-3', 10), { kind: 'partial', start: 7, end: 9 });
assert.deepEqual(parseWavByteRange('bytes=20-25', 10), { kind: 'unsatisfiable' });

const full = buildWavAudioResponse(audio, new Request('http://test/tts'));
assert.equal(full.status, 200);
assert.equal(full.headers.get('Content-Length'), '10');
assert.equal(full.headers.get('Accept-Ranges'), 'bytes');

const partial = buildWavAudioResponse(
  audio,
  new Request('http://test/tts', { headers: { Range: 'bytes=1-3' } }),
);
assert.equal(partial.status, 206);
assert.equal(partial.headers.get('Content-Range'), 'bytes 1-3/10');
assert.equal(partial.headers.get('Content-Length'), '3');

console.log('lib/tts/wav-response.test.ts: ok');