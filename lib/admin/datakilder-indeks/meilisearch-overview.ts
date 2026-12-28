import 'server-only';

import { isMeilisearchConfigured } from '@/lib/meilisearch/config';
import {
  meilisearchGetIndex,
  meilisearchGetIndexStats,
} from '@/lib/meilisearch/client';
import { meilisearchIndexUid } from '@/lib/meilisearch/config';
import { TVERRSOK_N8N_INDEX_UIDS } from '@/lib/meilisearch/index-uids';
import type {
  DatakilderIndeksMeilisearchPayload,
  MeilisearchIndexOverviewRow,
} from '@/lib/admin/datakilder-indeks/types';

const INDEX_LABELS: Record<string, string> = {
  fm_tverrsok: 'Tverrsøk (fm_tverrsok)',
  stortinget_issues: 'Stortingssaker',
  stortinget_hearings: 'Høringer',
  media_appearances: 'Medieopptredener',
  blog_posts: 'Blogginnlegg',
};

function labelForIndex(indexUid: string): string {
  return INDEX_LABELS[indexUid] ?? indexUid;
}

function maxIso(dates: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestMs = Number.NEGATIVE_INFINITY;
  for (const iso of dates) {
    if (!iso) continue;
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms)) continue;
    if (ms > bestMs) {
      bestMs = ms;
      best = iso;
    }
  }
  return best;
}

export async function loadDatakilderIndeksMeilisearchOverview(): Promise<DatakilderIndeksMeilisearchPayload> {
  if (!isMeilisearchConfigured()) {
    return {
      status: 'not_configured',
      message:
        'MEILISEARCH_HOST og MEILISEARCH_API_KEY må være satt på fm-admin (samme verdier som fm-web i Coolify; ingen felles proxy i kodebasen).',
    };
  }

  const indexUids = [meilisearchIndexUid(), ...TVERRSOK_N8N_INDEX_UIDS].filter(
    (value, index, all) => all.indexOf(value) === index,
  );

  const rows: MeilisearchIndexOverviewRow[] = [];
  let anyStatsOk = false;

  for (const indexUid of indexUids) {
    const [statsRes, metaRes] = await Promise.all([
      meilisearchGetIndexStats(indexUid),
      meilisearchGetIndex(indexUid),
    ]);

    if (!statsRes.ok) {
      rows.push({
        indexUid,
        label: labelForIndex(indexUid),
        numberOfDocuments: 0,
        isIndexing: false,
        updatedAt: null,
      });
      continue;
    }

    anyStatsOk = true;
    const updatedAt = metaRes.ok ? metaRes.data.updatedAt ?? null : null;
    rows.push({
      indexUid,
      label: labelForIndex(indexUid),
      numberOfDocuments: statsRes.data.numberOfDocuments ?? 0,
      isIndexing: Boolean(statsRes.data.isIndexing),
      updatedAt,
    });
  }

  if (!anyStatsOk) {
    return {
      status: 'error',
      message:
        'Kunne ikke hente Meilisearch-statistikk. Sjekk MEILISEARCH_HOST og MEILISEARCH_API_KEY på fm-admin (samme nøkler som fm-web i Coolify).',
    };
  }

  return {
    status: 'ready',
    hostConfigured: true,
    indexes: rows,
    lastSyncAt: maxIso(rows.map((row) => row.updatedAt)),
  };
}