import assert from 'node:assert/strict';
import { parseTtsContentQuery } from '@/lib/tts/api-query';

assert.deepEqual(parseTtsContentQuery({ kind: 'blogg', id: 'min-artikkel' }), {
  ok: true,
  kind: 'blogg',
  id: 'min-artikkel',
  voice: 'lars',
});

assert.equal(parseTtsContentQuery({ kind: 'sak', id: '' }).ok, false);
assert.equal(parseTtsContentQuery({ kind: 'x', id: '1' }).ok, false);

assert.deepEqual(parseTtsContentQuery({ kind: 'sak', id: ' 200329 ' }), {
  ok: true,
  kind: 'sak',
  id: '200329',
  voice: 'lars',
});

assert.deepEqual(
  parseTtsContentQuery({ kind: 'blogg', id: null, slug: 'mitt-innlegg' }),
  { ok: true, kind: 'blogg', id: 'mitt-innlegg', voice: 'lars' },
);

assert.deepEqual(parseTtsContentQuery({ kind: 'sak', id: '1', voice: 'ingrid' }), {
  ok: true,
  kind: 'sak',
  id: '1',
  voice: 'ingrid',
});

assert.deepEqual(parseTtsContentQuery({ kind: 'sak', id: '1', voice: 'ukjent' }), {
  ok: true,
  kind: 'sak',
  id: '1',
  voice: 'lars',
});

console.log('lib/tts/api-query.test.ts: ok');