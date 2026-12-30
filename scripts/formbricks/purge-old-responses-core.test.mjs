import assert from 'node:assert/strict';
import { test } from 'node:test';

import { purgePassSimulation } from './lib/purge-old-responses-core.mjs';

test('pagination re-queries from offset 0 after deletions', () => {
  const cutoff = 1000;
  const pages = [
    [
      { id: 'old-1', createdAt: 100 },
      { id: 'old-2', createdAt: 200 },
      { id: 'new-1', createdAt: 5000 },
    ],
    [
      { id: 'old-2', createdAt: 200 },
      { id: 'new-1', createdAt: 5000 },
    ],
    [{ id: 'new-1', createdAt: 5000 }],
  ];

  const { deleted } = purgePassSimulation(pages, cutoff, false);
  assert.equal(deleted, 2);
});