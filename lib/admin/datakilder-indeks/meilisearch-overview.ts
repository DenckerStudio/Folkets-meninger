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
  fm_tverrsok: 'Tverrsøk',
  stortinget_issues: 'Stortingssaker',
  stortinget_hearings: 'Høringer',
  media_appearances: 'Medieopptredener',
  blog_posts: 'Blogginnlegg',
};

function labelForIndex(indexUid: string): string {
  return INDEX_LABELS[indexUid] ?? 'Søkeindeks';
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
        'Tverrsøk er ikke konfigurert i admin. Sett opp Meilisearch på fm-admin (samme oppsett som nettsiden).',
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
        statsLoadFailed: true,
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
      statsLoadFailed: false,
    });
  }

  if (!anyStatsOk) {
    return {
      status: 'error',
      message:
        'Kunne ikke hente tverrsøksstatistikk. Kontroller at Meilisearch er tilgjengelig fra fm-admin.',
    };
  }

  return {
    status: 'ready',
    hostConfigured: true,
    indexes: rows,
    lastSyncAt: maxIso(rows.map((row) => row.updatedAt)),
  };
}