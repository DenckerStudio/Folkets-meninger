import assert from 'node:assert/strict';
import type { BackfillSupabase } from '@/lib/backfill-embedding-v2/supabase-client';
import {
  drainEmbeddingV2IngestQueue,
  EMBEDDING_V2_INGEST_MAX_IN_FLIGHT,
  enqueueEmbeddingV2Ingest,
  resetEmbeddingV2IngestQueueForTests,
} from './ingest-queue-core';

const fakeSupabase = {} as BackfillSupabase;

async function run(): Promise<void> {
  assert.ok(EMBEDDING_V2_INGEST_MAX_IN_FLIGHT >= 1);

  const prevUrl = process.env.EMBED_QUERY_URL;
  process.env.EMBED_QUERY_URL = 'http://embed.example:11435';

  let inFlightMax = 0;
  let current = 0;
  let batchCalls = 0;

  const deps = {
    resolveSupabase: () => fakeSupabase,
    runBatches: async () => {
      batchCalls += 1;
      current += 1;
      inFlightMax = Math.max(inFlightMax, current);
      await new Promise((resolve) => setTimeout(resolve, 20));
      current -= 1;
      return { batches: 1, saved: 1, claimed: 1 };
    },
  };

  try {
    resetEmbeddingV2IngestQueueForTests();
    for (let i = 0; i < 6; i += 1) {
      enqueueEmbeddingV2Ingest(`issue-${i}`, deps);
    }
    await drainEmbeddingV2IngestQueue(deps);
    assert.ok(batchCalls >= 1);
    assert.ok(inFlightMax <= EMBEDDING_V2_INGEST_MAX_IN_FLIGHT);
  } finally {
    if (prevUrl === undefined) delete process.env.EMBED_QUERY_URL;
    else process.env.EMBED_QUERY_URL = prevUrl;
  }

  resetEmbeddingV2IngestQueueForTests();
  batchCalls = 0;
  enqueueEmbeddingV2Ingest('no-embed-url', deps);
  delete process.env.EMBED_QUERY_URL;
  delete process.env.EMBED_BACKFILL_URL;
  await drainEmbeddingV2IngestQueue(deps);
  assert.equal(batchCalls, 0);

  console.log('lib/embedding-v2/ingest-queue.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});