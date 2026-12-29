import {
  meilisearchEnsureIndex,
  meilisearchSearch,
  meilisearchSwapIndexes,
  meilisearchUpdateIndexSettings,
  meilisearchUpsertDocuments,
  meilisearchWaitForTask,
  meilisearchDeleteIndex,
} from '@/lib/meilisearch/client';
import type { LovdataParagraphDoc } from '@/lib/lovdata/parse-document';

export const LOVDATA_MEILI_INDEX_UID = 'fm_lovdata';
export const LOVDATA_MEILI_STAGING_UID = 'fm_lovdata_staging';

const LOVDATA_INDEX_SETTINGS = {
  searchableAttributes: [
    'title',
    'paragraph_display',
    'paragraph_heading',
    'chapter_heading',
    'section_heading',
    'excerpt',
    'paragraph',
    'document_id',
    'ministry',
    'eos_references',
  ],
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
    'paragraph_display',
    'excerpt',
    'chapter_heading',
    'section_heading',
    'paragraph_heading',
    'archive_kind',
  ],
  filterableAttributes: ['archive_kind', 'document_id'],
};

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
  paragraph_display: string;
  excerpt: string;
  chapter_heading: string;
  section_heading: string;
  paragraph_heading: string;
  archive_kind: 'lov' | 'forskrift';
};

export function toLovdataMeiliDocument(row: LovdataParagraphDoc): LovdataMeiliDocument {
  const display =
    row.paragraph_display?.trim() ||
    row.paragraph ||
    'innledning';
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
    paragraph_display: display,
    excerpt: row.excerpt,
    chapter_heading: row.chapter_heading,
    section_heading: row.section_heading,
    paragraph_heading: row.paragraph_heading,
    archive_kind: row.archive_kind,
  };
}

export async function ensureLovdataMeilisearchIndexFor(
  indexUid: string,
): Promise<{ ok: boolean; error?: string }> {
  const ensured = await meilisearchEnsureIndex(indexUid);
  if (!ensured.ok) return { ok: false, error: ensured.error };
  const settings = await meilisearchUpdateIndexSettings(indexUid, LOVDATA_INDEX_SETTINGS);
  if (!settings.ok) return { ok: false, error: settings.error };
  return { ok: true };
}

export async function ensureLovdataMeilisearchIndex(): Promise<{ ok: boolean; error?: string }> {
  return ensureLovdataMeilisearchIndexFor(LOVDATA_MEILI_INDEX_UID);
}

export async function upsertLovdataDocuments(
  docs: LovdataParagraphDoc[],
  indexUid: string = LOVDATA_MEILI_INDEX_UID,
): Promise<{ ok: boolean; error?: string; count: number }> {
  const prepared = docs.map(toLovdataMeiliDocument);
  const batches: LovdataMeiliDocument[][] = [];
  const size = 500;
  for (let i = 0; i < prepared.length; i += size) {
    batches.push(prepared.slice(i, i + size));
  }
  let count = 0;
  for (const batch of batches) {
    const res = await meilisearchUpsertDocuments(indexUid, batch);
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

/** Atomically replace the live Lovdata index with a fully built staging index. */
export async function swapLovdataStagingToLive(): Promise<{ ok: boolean; error?: string }> {
  const swapped = await meilisearchSwapIndexes([
    LOVDATA_MEILI_INDEX_UID,
    LOVDATA_MEILI_STAGING_UID,
  ]);
  if (!swapped.ok) return { ok: false, error: swapped.error };
  const taskUid = (swapped.data as { taskUid?: number } | undefined)?.taskUid;
  if (typeof taskUid === 'number') {
    const waited = await meilisearchWaitForTask(taskUid, { timeoutMs: 180_000 });
    if (!waited.ok) return { ok: false, error: waited.error };
  }
  const deleted = await meilisearchDeleteIndex(LOVDATA_MEILI_STAGING_UID);
  if (!deleted.ok && deleted.status !== 404) {
    return { ok: false, error: deleted.error };
  }
  return { ok: true };
}

export async function discardLovdataStagingIndex(): Promise<void> {
  const deleted = await meilisearchDeleteIndex(LOVDATA_MEILI_STAGING_UID);
  if (!deleted.ok && deleted.status !== 404) {
    throw new Error(deleted.error ?? 'Kunne ikke slette staging-indeks');
  }
}

export async function searchLovdataParagraphs(
  query: string,
  limit = 8,
  filter?: string,
): Promise<LovdataMeiliDocument[]> {
  const res = await meilisearchSearch(LOVDATA_MEILI_INDEX_UID, {
    q: query,
    limit,
    filter,
  });
  if (!res.ok || !res.data?.hits) return [];
  return res.data.hits
    .map((hit) => hit as unknown as LovdataMeiliDocument)
    .filter((row) => row && typeof row.id === 'string');
}

export async function searchLovdataParagraphsInDocument(
  documentId: string,
  query: string,
  limit = 24,
): Promise<LovdataMeiliDocument[]> {
  const escaped = documentId.replace(/"/g, '\\"');
  return searchLovdataParagraphs(query, limit, `document_id = "${escaped}"`);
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

/** When a law title matches, pull subject/hint terms from inside that document. */
export async function expandLovdataHitsWithinMatchedDocuments(input: {
  seedRows: LovdataMeiliDocument[];
  hints: { lawTitles: string[]; norwegianTerms: string[] };
  searchQuery: string;
  titleMatchScore: (hintTitle: string, documentTitle: string) => number;
  inDocumentLimit?: number;
}): Promise<LovdataMeiliDocument[]> {
  const seen = new Set(input.seedRows.map((r) => r.id));
  const merged = [...input.seedRows];
  const docIds = new Set<string>();
  for (const row of input.seedRows) {
    for (const hintTitle of input.hints.lawTitles) {
      if (input.titleMatchScore(hintTitle, row.title) >= 0.45) {
        docIds.add(row.document_id);
        break;
      }
    }
  }
  for (const hintTitle of input.hints.lawTitles) {
    const trimmed = hintTitle.trim();
    if (trimmed.length < 6) continue;
    const titleHits = await searchLovdataParagraphs(trimmed, 6);
    for (const row of titleHits) {
      if (input.titleMatchScore(hintTitle, row.title) >= 0.45) {
        docIds.add(row.document_id);
      }
    }
  }
  if (docIds.size === 0) return merged;

  const innerQueries = [
    ...input.hints.norwegianTerms.filter((t) => t.trim().length >= 4).slice(0, 6),
    ...input.searchQuery
      .toLowerCase()
      .split(/[^a-zæøå0-9]+/i)
      .filter((t) => t.length >= 5)
      .slice(0, 4),
  ];
  const uniqueQueries = [...new Set(innerQueries.map((q) => q.trim().toLowerCase()))].filter(
    (q) => q.length >= 4,
  );

  for (const documentId of docIds) {
    for (const query of uniqueQueries) {
      const rows = await searchLovdataParagraphsInDocument(
        documentId,
        query,
        input.inDocumentLimit ?? 20,
      );
      for (const row of rows) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        merged.push(row);
      }
    }
  }
  return merged;
}