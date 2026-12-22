import assert from 'node:assert/strict';
import { parseTtsContentQuery } from '@/lib/tts/api-query';

assert.deepEqual(parseTtsContentQuery({ kind: 'blogg', id: 'min-artikkel' }), {
  ok: true,
  kind: 'blogg',
  id: 'min-artikkel',
});

assert.equal(parseTtsContentQuery({ kind: 'sak', id: '' }).ok, false);
assert.equal(parseTtsContentQuery({ kind: 'x', id: '1' }).ok, false);

console.log('lib/tts/api-query.test.ts: ok');