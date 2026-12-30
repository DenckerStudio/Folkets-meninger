import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PAGE_SIZE,
  isOlderThanCutoff,
  purgeOldResponsesPaginated,
} from './lib/purge-old-responses-core.mjs';

function buildMockStore(newestFirstRows) {
  const store = [...newestFirstRows];
  return {
    async fetchPage(offset) {
      return store.slice(offset, offset + PAGE_SIZE);
    },
    async deleteResponse(id) {
      const index = store.findIndex((row) => row.id === id);
      if (index >= 0) store.splice(index, 1);
    },
    store,
  };
}

test('nyeste først: 150 nye + 200 gamle slettes over alle sider', async () => {
  const cutoff = 1000;
  const rows = [];
  for (let i = 0; i < 150; i += 1) {
    rows.push({ id: `new-${i}`, createdAt: 5000 + i });
  }
  for (let i = 0; i < 200; i += 1) {
    rows.push({ id: `old-${i}`, createdAt: 100 + i });
  }
  const mock = buildMockStore(rows);

  const { deleted, scanned } = await purgeOldResponsesPaginated({
    fetchPage: (offset) => mock.fetchPage(offset),
    deleteResponse: (id) => mock.deleteResponse(id),
    cutoffMs: cutoff,
    dryRun: false,
  });

  assert.equal(deleted, 200);
  assert.ok(scanned >= 350);
  assert.equal(mock.store.length, 150);
  assert.ok(mock.store.every((row) => row.createdAt >= cutoff));
});

test('dry-run skanner alle sider uten evig løkke', async () => {
  const cutoff = 1000;
  const rows = [];
  for (let i = 0; i < PAGE_SIZE + 5; i += 1) {
    rows.push({ id: `old-${i}`, createdAt: 100 });
  }
  let fetchCalls = 0;
  const mock = buildMockStore(rows);

  const { deleted } = await purgeOldResponsesPaginated({
    fetchPage: async (offset) => {
      fetchCalls += 1;
      return mock.fetchPage(offset);
    },
    cutoffMs: cutoff,
    dryRun: true,
  });

  assert.equal(deleted, PAGE_SIZE + 5);
  assert.ok(fetchCalls >= 2 && fetchCalls <= 4, `fetchCalls=${fetchCalls}`);
  assert.equal(mock.store.length, PAGE_SIZE + 5);
});

test('isOlderThanCutoff', () => {
  assert.equal(isOlderThanCutoff({ createdAt: 500 }, 1000), true);
  assert.equal(isOlderThanCutoff({ createdAt: 1500 }, 1000), false);
});