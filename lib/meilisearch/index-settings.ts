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
      'party_code',
      'party_name',
      'promise_text',
      'chapter',
      'topic_tags',
      'entity_type',
    ],
    filterableAttributes: ['kind', 'politicianId', 'party_code', 'period', 'entity_type'],
    sortableAttributes: ['airDate', 'publishedAt'],
    displayedAttributes: [
      'id',
      'kind',
      'entity_type',
      'title',
      'excerpt',
      'href',
      'sourceLabel',
      'politicianId',
      'politicianName',
      'topic',
      'airDate',
      'publishedAt',
      'party_code',
      'party_name',
      'period',
      'chapter',
      'topic_tags',
      'source_url',
      'promise_text',
    ],
  });

  if (!settings.ok) {
    return { ok: false, error: settings.error };
  }

  return { ok: true };
}