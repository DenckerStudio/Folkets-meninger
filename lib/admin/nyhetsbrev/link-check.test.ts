import assert from 'node:assert/strict';
import { verifyNyhetsbrevItemLinks } from '@/lib/admin/nyhetsbrev/link-check';
import type { NyhetsbrevDraftItem } from '@/lib/admin/nyhetsbrev/types';

const items: NyhetsbrevDraftItem[] = [
  {
    id: 'stats:week',
    kind: 'stats',
    blockId: 'tall',
    title: 'Tall',
    url: '',
  },
  {
    id: 'blog:ok',
    kind: 'blog',
    blockId: 'blogg',
    title: 'OK',
    url: 'https://www.folkets-meninger.no/blogg/ok',
  },
];

const fetchImpl = async () =>
  new Response('<html><title>OK</title></html>', { status: 200, headers: { 'content-type': 'text/html' } });

async function run() {
  const checks = await verifyNyhetsbrevItemLinks(items, { fetchImpl });
  assert.equal(checks.length, 2);
  assert.equal(checks.every((row) => row.ok), true);
  console.log('lib/admin/nyhetsbrev/link-check.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});