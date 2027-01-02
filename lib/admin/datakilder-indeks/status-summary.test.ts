import assert from 'node:assert/strict';
import { measuredCount, summarizeEmbedQueue, summarizeIngestion, summarizeMeilisearch, summarizeV2Coverage } from './status-summary';
import {
  adminDatakilderIndeksE2eEmbedQueue, adminDatakilderIndeksE2eEmbeddings,
  adminDatakilderIndeksE2eIngestion, adminDatakilderIndeksE2eMeilisearch,
} from './e2e-fixtures';

assert.equal(measuredCount(0), 0);
assert.equal(measuredCount(-1), null);
assert.equal(measuredCount(Number.NaN), null);
assert.equal(measuredCount('0'), null);

const ing = summarizeIngestion({ status: 'ready', data: adminDatakilderIndeksE2eIngestion });
assert.equal(ing?.healthy, 3);
assert.equal(ing?.checked, 4);
assert.equal(ing?.down, 1);
assert.equal(ing?.recentErrors, 1);
const partial = summarizeIngestion({ status: 'ready', data: {
  ...adminDatakilderIndeksE2eIngestion, status: 'partial', crawlErrorsStatus: 'error',
} });
assert.equal(partial?.partial, true);
assert.equal(partial?.recentErrors, null);
assert.equal(summarizeIngestion({ status: 'loading' }), null);

const v2 = summarizeV2Coverage(adminDatakilderIndeksE2eEmbeddings);
assert.deepEqual(v2, { ready: 50000, pending: 120, failed: 3, missingVector: 0, withoutChunks: 50 });
assert.equal(summarizeV2Coverage({ ...adminDatakilderIndeksE2eEmbeddings, ready: false }), null);
assert.equal(summarizeV2Coverage({ ...adminDatakilderIndeksE2eEmbeddings, v2: null }), null);

if (adminDatakilderIndeksE2eEmbedQueue.status === 'ready') {
  const data = adminDatakilderIndeksE2eEmbedQueue;
  assert.equal(summarizeEmbedQueue({ status: 'ready', data }).pending, 120);
  const zero = summarizeEmbedQueue({ status: 'ready', data: { ...data, queue: { ...data.queue, embeddingQueuePending: 0 } } });
  assert.equal(zero.pending, 0);
  const failed = summarizeEmbedQueue({ status: 'ready', data: {
    ...data, pipelineHealthError: true, message: 'Kødata feilet',
  } });
  assert.equal(failed.pending, null);
  assert.equal(failed.queueMessage, 'Kødata feilet');
}
assert.equal(summarizeEmbedQueue({ status: 'error', message: 'Feilet' }).pending, null);
assert.equal(summarizeEmbedQueue({ status: 'ready', data: { status: 'not_configured', queue: null } }).pending, null);

if (adminDatakilderIndeksE2eMeilisearch.status === 'ready') {
  const data = adminDatakilderIndeksE2eMeilisearch;
  const partiallyMeasured = summarizeMeilisearch({ status: 'ready', data: {
    ...data, indexes: data.indexes.map((row, i) => ({ ...row, statsLoadFailed: i === 0, isIndexing: i <= 1 })),
  } });
  assert.equal(partiallyMeasured?.measured, 2);
  assert.equal(partiallyMeasured?.failed, 1);
  assert.equal(partiallyMeasured?.indexing, 1);
  assert.equal(partiallyMeasured?.lastSyncAt, '2026-12-28T07:30:00.000Z');
  const none = summarizeMeilisearch({ status: 'ready', data: { ...data, indexes: [] } });
  assert.equal(none?.indexing, null);
}
assert.equal(summarizeMeilisearch({ status: 'ready', data: { status: 'error', message: 'Feilet' } }), null);
console.log('lib/admin/datakilder-indeks/status-summary.test.ts: ok');
