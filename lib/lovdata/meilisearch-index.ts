import {
  meilisearchEnsureIndex,
  meilisearchSearch,
  meilisearchUpdateIndexSettings,
  meilisearchUpsertDocuments,
  meilisearchWaitForTask,
} from '@/lib/meilisearch/client';
import type { LovdataParagraphDoc } from '@/lib/lovdata/parse-document';

export const LOVDATA_MEILI_INDEX_UID = 'fm_lovdata';

export type LovdataMeiliDocument = {
  id: string;
  dokid: string;
  document_id: string;
  lovdata_url: string;
  title: string;
  ministry: string | null;
  date_in_force: string | null;
  last_change_in_force: string | null;
  eos_references: string[];
  paragraph: string;
  excerpt: string;
  archive_kind: 'lov' | 'forskrift';
};

export function toLovdataMeiliDocument(row: LovdataParagraphDoc): LovdataMeiliDocument {
  return {
    id: row.id,
    dokid: row.dokid,
    document_id: row.document_id,
    lovdata_url: row.lovdata_url,
    title: row.title,
    ministry: row.ministry,
    date_in_force: row.date_in_force,
    last_change_in_force: row.last_change_in_force,
    eos_references: row.eos_references,
    paragraph: row.paragraph,
    excerpt: row.excerpt,
    archive_kind: row.archive_kind,
  };
}

export async function ensureLovdataMeilisearchIndex(): Promise<{ ok: boolean; error?: string }> {
  const ensured = await meilisearchEnsureIndex(LOVDATA_MEILI_INDEX_UID);
  if (!ensured.ok) return { ok: false, error: ensured.error };
  const settings = await meilisearchUpdateIndexSettings(LOVDATA_MEILI_INDEX_UID, {
    searchableAttributes: ['title', 'document_id', 'excerpt', 'paragraph', 'ministry', 'eos_references'],
    displayedAttributes: [
      'id',
      'dokid',
      'document_id',
      'lovdata_url',
      'title',
      'ministry',
      'date_in_force',
      'last_change_in_force',
      'eos_references',
      'paragraph',
      'excerpt',
      'archive_kind',
    ],
    filterableAttributes: ['archive_kind', 'document_id'],
  });
  if (!settings.ok) return { ok: false, error: settings.error };
  return { ok: true };
}

export async function upsertLovdataDocuments(
  docs: LovdataParagraphDoc[],
): Promise<{ ok: boolean; error?: string; count: number }> {
  const prepared = docs.map(toLovdataMeiliDocument);
  const batches: LovdataMeiliDocument[][] = [];
  const size = 500;
  for (let i = 0; i < prepared.length; i += size) {
    batches.push(prepared.slice(i, i + size));
  }
  let count = 0;
  for (const batch of batches) {
    const res = await meilisearchUpsertDocuments(LOVDATA_MEILI_INDEX_UID, batch);
    if (!res.ok) return { ok: false, error: res.error, count };
    const taskUid = (res.data as { taskUid?: number } | undefined)?.taskUid;
    if (typeof taskUid === 'number') {
      const waited = await meilisearchWaitForTask(taskUid, { timeoutMs: 180_000 });
      if (!waited.ok) return { ok: false, error: waited.error, count };
    }
    count += batch.length;
  }
  return { ok: true, count };
}

export async function searchLovdataParagraphs(
  query: string,
  limit = 8,
): Promise<LovdataMeiliDocument[]> {
  const res = await meilisearchSearch(LOVDATA_MEILI_INDEX_UID, {
    q: query,
    limit,
  });
  if (!res.ok || !res.data?.hits) return [];
  return res.data.hits
    .map((hit) => hit as unknown as LovdataMeiliDocument)
    .filter((row) => row && typeof row.id === 'string');
}

export async function searchLovdataParagraphsMulti(
  queries: string[],
  limitPerQuery = 10,
): Promise<LovdataMeiliDocument[]> {
  const seen = new Set<string>();
  const merged: LovdataMeiliDocument[] = [];
  for (const query of queries) {
    const trimmed = query.trim();
    if (!trimmed) continue;
    const rows = await searchLovdataParagraphs(trimmed, limitPerQuery);
    for (const row of rows) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      merged.push(row);
    }
  }
  return merged;
}