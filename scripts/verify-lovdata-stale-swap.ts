/**
 * Verifiser at full reindex med swap fjerner utdaterte Meili-id-er.
 * npx tsx scripts/verify-lovdata-stale-swap.ts
 */
import {
  LOVDATA_MEILI_INDEX_UID,
  ensureLovdataMeilisearchIndex,
  toLovdataMeiliDocument,
} from '@/lib/lovdata/meilisearch-index';
import { reindexLovdataArchivesToMeilisearch } from '@/lib/lovdata/sync-archives';
import { meilisearchIndexStats, meilisearchSearch, meilisearchUpsertDocuments } from '@/lib/meilisearch/client';
import type { LovdataParagraphDoc } from '@/lib/lovdata/parse-document';

const STALE_ID = 'stale-parser-id:NL/lov/0000-00-00:ordinal-999999';

async function main() {
  const ensured = await ensureLovdataMeilisearchIndex();
  if (!ensured.ok) throw new Error(ensured.error);

  const before = await meilisearchIndexStats(LOVDATA_MEILI_INDEX_UID);
  if (!before.ok) throw new Error(before.error ?? 'stats');
  const beforeCount = before.data?.numberOfDocuments ?? 0;

  const fake: LovdataParagraphDoc = {
    id: STALE_ID,
    dokid: 'NL/lov/0000-00-00',
    document_id: 'NL/lov/0000-00-00',
    lovdata_url: 'https://lovdata.no/dokument/NL/lov/0000-00-00',
    title: 'Stale testlov (skal forsvinne)',
    ministry: null,
    date_in_force: null,
    last_change_in_force: null,
    eos_references: [],
    paragraph: 'ordinal-999999',
    paragraph_display: '§999999',
    excerpt: 'Stale rad for swap-test.',
    chapter_heading: '',
    section_heading: '',
    paragraph_heading: '',
    archive_kind: 'lov',
  };
  const upsert = await meilisearchUpsertDocuments(LOVDATA_MEILI_INDEX_UID, [
    toLovdataMeiliDocument(fake),
  ]);
  if (!upsert.ok) throw new Error(upsert.error);

  const withStale = await meilisearchIndexStats(LOVDATA_MEILI_INDEX_UID);
  if (!withStale.ok) throw new Error(withStale.error ?? 'stats');
  const withStaleCount = withStale.data?.numberOfDocuments ?? 0;

  const rebuilt = await reindexLovdataArchivesToMeilisearch();
  const after = await meilisearchIndexStats(LOVDATA_MEILI_INDEX_UID);
  if (!after.ok) throw new Error(after.error ?? 'stats');
  const afterCount = after.data?.numberOfDocuments ?? 0;

  const searchStale = await meilisearchSearch(LOVDATA_MEILI_INDEX_UID, { q: STALE_ID, limit: 1 });
  const staleHit = searchStale.ok ? searchStale.data?.hits?.[0] : undefined;

  console.log(
    JSON.stringify(
      {
        beforeCount,
        withStaleCount,
        afterCount,
        rebuiltParagraphs: rebuilt.totalParagraphs,
        staleDocStillPresent: Boolean(staleHit),
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});