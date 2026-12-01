import assert from 'node:assert/strict';
import {
  PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY,
  runEmbeddingCatchupIngest,
} from './pipeline-catchup';

async function main(): Promise<void> {
  assert.ok(PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY >= 3);
  assert.ok(PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY <= 5);

  const prevBackfill = process.env.EMBED_BACKFILL_URL;
  const prevSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.EMBED_BACKFILL_URL = 'http://embed.example:11435';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.example';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test';

  let inFlight = 0;
  let maxInFlight = 0;
  const enqueued: string[] = [];

  await runEmbeddingCatchupIngest(
    Array.from({ length: 12 }, (_, i) => String(200_000 + i)),
    {
      enqueueIngest: async (issueId) => {
        enqueued.push(issueId);
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 25));
        inFlight -= 1;
      },
    },
  );

  assert.equal(enqueued.length, 12);
  assert.ok(maxInFlight <= PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY);
  assert.ok(maxInFlight > 1, 'expected parallel ingest enqueue');

  if (prevBackfill === undefined) delete process.env.EMBED_BACKFILL_URL;
  else process.env.EMBED_BACKFILL_URL = prevBackfill;
  if (prevSupabase === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = prevSupabase;
  if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;

  console.log('pipeline-catchup-concurrency.test.ts: ok');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});