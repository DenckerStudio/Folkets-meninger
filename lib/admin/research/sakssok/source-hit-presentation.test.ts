import assert from 'node:assert/strict';
import { presentSourceHit } from '@/lib/admin/research/sakssok/source-hit-presentation';

const hit = presentSourceHit({
  id: 'lov:1',
  title: 'Forskrift over 3&#xa0;500 kg',
  url: 'https://lovdata.no/dokument/x',
  domain: 'lovdata.no',
  snippet: 'vekt over 3&#xa0;500',
  publishedAt: null,
  sourceType: 'lovdata',
});

assert.equal(hit.title, 'Forskrift over 3 500 kg');
assert.equal(hit.snippet, 'vekt over 3 500');

console.log('source-hit-presentation.test.ts: ok');