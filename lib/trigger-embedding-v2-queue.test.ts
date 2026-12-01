import assert from 'node:assert/strict';
import {
  drainEmbeddingV2IngestQueue,
  resetEmbeddingV2IngestQueueForTests,
} from '@/lib/embedding-v2/ingest-queue';
import { triggerEmbeddingV2Queue } from './trigger-embedding-v2-queue';

async function run(): Promise<void> {
  const prevUrl = process.env.EMBED_QUERY_URL;
  process.env.EMBED_QUERY_URL = 'http://embed.example:11435';

  let batchRuns = 0;
  const deps = {
    maxBatches: 1,
    runBatches: async () => {
      batchRuns += 1;
      return { batches: 1, saved: 2, claimed: 2 };
    },
  };

  try {
    resetEmbeddingV2IngestQueueForTests();
    triggerEmbeddingV2Queue('103102');
    await drainEmbeddingV2IngestQueue(deps);
    assert.equal(batchRuns, 1);
  } finally {
    if (prevUrl === undefined) delete process.env.EMBED_QUERY_URL;
    else process.env.EMBED_QUERY_URL = prevUrl;
  }

  console.log('trigger-embedding-v2-queue.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});