/**
 * Full Lovdata → lokal Meilisearch (uten Supabase state).
 * MEILISEARCH_HOST=http://127.0.0.1:7700 MEILISEARCH_API_KEY=... npx tsx scripts/reindex-lovdata-meilisearch-local.ts
 */
import { reindexLovdataArchivesToMeilisearch } from '@/lib/lovdata/sync-archives';

async function main() {
  const result = await reindexLovdataArchivesToMeilisearch();
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});