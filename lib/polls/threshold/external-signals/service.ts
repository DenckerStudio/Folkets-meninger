import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  topicExternalSignalUpsertKey,
  type TopicExternalSignalItem,
} from '@/lib/polls/threshold/external-signals/ops-schema';
import { getServiceSupabase } from '@/lib/supabase';

export type UpsertTopicExternalSignalsResult =
  | { ok: true; upserted: number; skipped: number }
  | { ok: false; error: string; status: number };

function dedupeBatchItems(items: TopicExternalSignalItem[]): {
  unique: TopicExternalSignalItem[];
  skipped: number;
} {
  const seen = new Set<string>();
  const unique: TopicExternalSignalItem[] = [];
  let skipped = 0;
  for (const item of items) {
    const key = topicExternalSignalUpsertKey(item.kind, item.external_id);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }
  return { unique, skipped };
}

export async function upsertTopicExternalSignals(
  items: TopicExternalSignalItem[],
): Promise<UpsertTopicExternalSignalsResult> {
  const { unique, skipped: duplicateSkipped } = dedupeBatchItems(items);
  if (unique.length === 0) {
    return { ok: true, upserted: 0, skipped: duplicateSkipped };
  }

  const now = new Date().toISOString();
  const rows = unique.map((item) => ({
    kind: item.kind,
    external_id: item.external_id,
    title: item.title,
    url: item.url,
    source: item.source,
    published_at: item.published_at,
    deadline_at: item.deadline_at,
    related_issue_ids: item.related_issue_ids,
    updated_at: now,
  }));

  const service = getServiceSupabase();
  const { error } = await service.from('topic_external_signals').upsert(rows, {
    onConflict: 'kind,external_id',
  });

  if (error) {
    logPostgrestError('[topic-signals/external] upsert', error);
    return { ok: false, error: 'Kunne ikke lagre eksterne signaler', status: 500 };
  }

  return { ok: true, upserted: unique.length, skipped: duplicateSkipped };
}