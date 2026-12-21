import { logPostgrestError } from '@/lib/admin/postgrest-error';
import {
  debattenAppearanceUpsertKey,
  type DebattenAppearance,
  type DebattenIngestSignal,
} from '@/lib/media/debatten-ingest/ops-schema';
import { upsertTopicExternalSignals } from '@/lib/polls/threshold/external-signals/service';
import { getServiceSupabase } from '@/lib/supabase';

export type IngestDebattenAppearancesResult =
  | { ok: true; upserted: number; skipped: number; signal_upserted: boolean }
  | { ok: false; error: string; status: number };

export function dedupeDebattenAppearances(items: DebattenAppearance[]): {
  unique: DebattenAppearance[];
  skipped: number;
} {
  const seen = new Set<string>();
  const unique: DebattenAppearance[] = [];
  let skipped = 0;
  for (const item of items) {
    const key = debattenAppearanceUpsertKey(item);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    unique.push(item);
  }
  return { unique, skipped };
}

export async function ingestDebattenAppearances(args: {
  appearances: DebattenAppearance[];
  signal?: DebattenIngestSignal;
}): Promise<IngestDebattenAppearancesResult> {
  const { unique, skipped: duplicateSkipped } = dedupeDebattenAppearances(args.appearances);
  if (unique.length === 0 && !args.signal) {
    return { ok: true, upserted: 0, skipped: duplicateSkipped, signal_upserted: false };
  }

  const now = new Date().toISOString();
  let upserted = 0;

  if (unique.length > 0) {
    const rows = unique.map((item) => ({
      politician_id: item.politician_id,
      source: item.source,
      episode_prf_id: item.episode_prf_id,
      episode_title: item.episode_title,
      air_date: item.air_date,
      topic: item.topic,
      summary_stance: item.summary_stance,
      source_url: item.source_url,
      updated_at: now,
    }));

    const service = getServiceSupabase();
    const { error } = await service.from('politician_media_appearances').upsert(rows, {
      onConflict: 'politician_id,source,episode_prf_id,topic',
    });

    if (error) {
      logPostgrestError('[media/debatten-ingest] upsert appearances', error);
      return { ok: false, error: 'Kunne ikke lagre medieopptredener', status: 500 };
    }
    upserted = unique.length;
  }

  let signalUpserted = false;
  if (args.signal) {
    const signalResult = await upsertTopicExternalSignals([
      {
        kind: 'nrk_debatten',
        external_id: args.signal.external_id,
        title: args.signal.title,
        url: args.signal.url,
        source: args.signal.source,
        published_at: args.signal.published_at,
        deadline_at: args.signal.deadline_at,
        related_issue_ids: args.signal.related_issue_ids,
      },
    ]);
    if (!signalResult.ok) {
      return { ok: false, error: signalResult.error, status: signalResult.status };
    }
    signalUpserted = signalResult.upserted > 0;
  }

  return {
    ok: true,
    upserted,
    skipped: duplicateSkipped,
    signal_upserted: signalUpserted,
  };
}