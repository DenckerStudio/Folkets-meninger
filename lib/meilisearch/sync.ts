import { meilisearchIndexUid } from '@/lib/meilisearch/config';
import { meilisearchUpsertDocuments } from '@/lib/meilisearch/client';
import { ensureFmTverrsokIndex } from '@/lib/meilisearch/index-settings';
import { loadMeiliDocumentsForKinds } from '@/lib/meilisearch/sync-loaders';
import type { MeiliCrossSearchKind } from '@/lib/meilisearch/types';

export { parseMeilisearchSyncKinds } from '@/lib/meilisearch/sync-kinds';

export type MeilisearchSyncResult =
  | { ok: true; indexUid: string; kinds: MeiliCrossSearchKind[]; documents: number }
  | { ok: false; error: string; status: number };

export async function syncMeilisearchKinds(
  kinds: readonly MeiliCrossSearchKind[],
): Promise<MeilisearchSyncResult> {
  const ensured = await ensureFmTverrsokIndex();
  if (!ensured.ok) {
    return { ok: false, error: ensured.error, status: 503 };
  }

  const documents = await loadMeiliDocumentsForKinds(kinds);
  const indexUid = meilisearchIndexUid();
  const upsert = await meilisearchUpsertDocuments(indexUid, documents);
  if (!upsert.ok) {
    return { ok: false, error: upsert.error, status: upsert.status };
  }

  return {
    ok: true,
    indexUid,
    kinds: [...kinds],
    documents: documents.length,
  };
}