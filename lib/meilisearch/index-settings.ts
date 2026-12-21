import { meilisearchIndexUid } from '@/lib/meilisearch/config';
import {
  meilisearchEnsureIndex,
  meilisearchUpdateIndexSettings,
} from '@/lib/meilisearch/client';

export async function ensureFmTverrsokIndex(): Promise<{ ok: true } | { ok: false; error: string }> {
  const indexUid = meilisearchIndexUid();
  const created = await meilisearchEnsureIndex(indexUid);
  if (!created.ok) {
    return { ok: false, error: created.error };
  }

  const settings = await meilisearchUpdateIndexSettings(indexUid, {
    searchableAttributes: [
      'title',
      'excerpt',
      'topic',
      'politicianName',
      'sourceLabel',
      'kind',
    ],
    filterableAttributes: ['kind', 'politicianId'],
    sortableAttributes: ['airDate', 'publishedAt'],
    displayedAttributes: [
      'id',
      'kind',
      'title',
      'excerpt',
      'href',
      'sourceLabel',
      'politicianId',
      'politicianName',
      'topic',
      'airDate',
      'publishedAt',
    ],
  });

  if (!settings.ok) {
    return { ok: false, error: settings.error };
  }

  return { ok: true };
}