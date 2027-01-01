import { unstable_cache } from 'next/cache';
import { normalizeAiLabels } from './ai-summary/normalize-labels';
import { UTFORSK_ISSUE_SEARCH_LIMIT } from './search/utforsk-issue-search-api';
import { getAnonSupabase, getServiceSupabase } from './supabase';
import {
  isDebattSak,
  mapSakPresentation,
  getSakKindLabel,
  type SakKind,
} from './stortinget-sak-presentation';
import {
  buildListSyncStatusFields,
  resolveSakListStatus,
  resolveSakStatusFromSources,
  type SakTreatmentStatus,
} from './sak-status';
import {
  parseStortingetDotNetDateToISO,
  parseStortingetDotNetDateToTimestamptz,
  stortingetUrl,
  type StortingetFormat,
} from './stortinget-utils';
import { STORTINGET_ACTIVE_SESSION_ID } from './stortinget-config';
import { getParticipationTotalsBatch } from './issue-participation-totals';
import type { SakListItem, SakVoteTotals, StortingetSak } from './stortinget';

const EMPTY_VOTES: SakVoteTotals = { for: 0, against: 0, abstain: 0, total: 0 };
const LIST_CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const MIN_DB_LIST_COUNT = 10;
const MEMORY_CACHE_TTL_MS = 30 * 60 * 1000;
/** Next fetch cache TTL for live `/eksport/saker` — must not use `no-store` on ISR/static routes. */
export const STORTINGET_RAW_SAKER_FETCH_REVALIDATE_SECONDS = 1800;
const DB_LIST_LIMIT = 500;

let memoryListCache: { items: SakListItem[]; expiresAt: number } | null = null;
let rawSakerMemoryCache: { items: StortingetSak[]; expiresAt: number } | null = null;
/**
 * `getPopularSaker` returns a small subset. It must never write that subset into
 * the shared list cache, or the full Utforsk list collapses to just those items
 * for the whole TTL. Keep popular in its own slot.
 */
let popularMemoryCache: { items: SakListItem[]; expiresAt: number } | null = null;

function readMemoryListCache(): SakListItem[] | null {
  if (!memoryListCache || memoryListCache.expiresAt <= Date.now()) {
    return null;
  }
  return memoryListCache.items;
}

function writeMemoryListCache(items: SakListItem[]) {
  if (items.length === 0) return;
  memoryListCache = {
    items,
    expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
  };
}

function readPopularMemoryCache(): SakListItem[] | null {
  if (!popularMemoryCache || popularMemoryCache.expiresAt <= Date.now()) {
    return null;
  }
  return popularMemoryCache.items;
}

function writePopularMemoryCache(items: SakListItem[]) {
  if (items.length === 0) return;
  popularMemoryCache = {
    items,
    expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
  };
}

export function getSakerFromMemoryCache(): SakListItem[] {
  return readMemoryListCache() ?? [];
}

function isProductionBuild(): boolean {
  return process.env.NEXT_PHASE === 'phase-production-build';
}

function canRefreshFromStortingetApi(): boolean {
  return !isProductionBuild();
}

type DbIssueRow = {
  id: string;
  title: string | null;
  summary: string | null;
  status: string | null;
  ferdigbehandlet: boolean | null;
  voting_closes_at: string | null;
  last_updated_at: string | null;
  last_synced_at?: string | null;
  sak_kind: SakKind | null;
  henvisning: string | null;
  dokumentgruppe: number | null;
  category: string | null;
  /** Optional thin fields only — never select full detail_json on list paths (egress). */
  detail_status?: number | null;
};

export function mapStortingetSakToListItem(sak: StortingetSak, votes: SakVoteTotals = EMPTY_VOTES): SakListItem {
  const presentation = mapSakPresentation({
    korttittel: sak.korttittel,
    tittel: sak.tittel,
    henvisning: sak.henvisning,
    dokumentgruppe: sak.dokumentgruppe,
    emneNavn: sak.emne_liste?.[0]?.navn,
  });

  return {
    id: sak.id.toString(),
    title: presentation.title || sak.korttittel || sak.tittel || `Sak ${sak.id}`,
    summary: presentation.summary,
    category: presentation.category,
    date: parseStortingetDotNetDateToISO(sak.sist_oppdatert_dato ?? ''),
    lastUpdatedAt: parseStortingetDotNetDateToTimestamptz(sak.sist_oppdatert_dato ?? ''),
    votes,
    status: resolveSakListStatus({
      numericStatus: sak.status,
    }),
    stortingetNumericStatus: sak.status,
    listInnstilling: {
      innstilling_id: sak.innstilling_id,
      innstilling_kode: sak.innstilling_kode,
    },
    sakKind: presentation.kind,
    henvisning: presentation.henvisning,
    dokumentgruppe: sak.dokumentgruppe ?? null,
    votingOpen: true,
    votingDaysLeft: null,
  };
}

function resolveRowTreatmentStatus(row: DbIssueRow): SakTreatmentStatus {
  return resolveSakStatusFromSources({
    ferdigbehandlet: row.ferdigbehandlet,
    cachedStatus: row.status,
    numericStatus: typeof row.detail_status === 'number' ? row.detail_status : null,
  });
}

function resolveRowVotingState(row: DbIssueRow, status: SakTreatmentStatus) {
  let votingOpen = status !== 'closed';
  let votingDaysLeft: number | null = null;

  if (row.voting_closes_at) {
    const closesMs = new Date(row.voting_closes_at).getTime();
    if (closesMs <= Date.now()) {
      votingOpen = false;
      votingDaysLeft = 0;
    } else if (status !== 'closed') {
      votingOpen = true;
      votingDaysLeft = Math.max(1, Math.ceil((closesMs - Date.now()) / 86_400_000));
    }
  }

  return { votingOpen, votingDaysLeft };
}

function mapDbRowToListItem(row: DbIssueRow, votes: SakVoteTotals = EMPTY_VOTES): SakListItem {
  const status = resolveRowTreatmentStatus(row);
  const { votingOpen, votingDaysLeft } = resolveRowVotingState(row, status);
  const category =
    row.category?.trim() ||
    (row.sak_kind ? getSakKindLabel(row.sak_kind) : 'Generelt');

  return {
    id: row.id,
    title: row.title || `Sak ${row.id}`,
    summary: row.summary || '',
    category,
    date: row.last_updated_at?.split('T')[0] ?? '',
    lastUpdatedAt: row.last_updated_at ?? null,
    votes,
    status,
    stortingetNumericStatus:
      typeof row.detail_status === 'number' ? row.detail_status : undefined,
    sakKind: row.sak_kind,
    henvisning: row.henvisning,
    dokumentgruppe: row.dokumentgruppe,
    votingOpen,
    votingDaysLeft,
  };
}

// Ranking is not authorization. Resolve only public rows and preserve the ranked order.
export async function getPublicRankedSaker(rankedIds: readonly string[]) {
  const ids = [...new Set(rankedIds.slice(0, UTFORSK_ISSUE_SEARCH_LIMIT))]
    .filter((id) => /^\d{1,12}$/.test(id));
  if (!ids.length) return [];

  const { data, error } = await getAnonSupabase()
    .from('stortinget_issues')
    .select('id, title, summary, category, status, ferdigbehandlet, voting_closes_at, last_updated_at, sak_kind, henvisning, dokumentgruppe, ai_labels')
    .in('id', ids)
    .in('status', ['pending', 'closed'])
    .not('title', 'is', null)
    .limit(ids.length);
  if (error || !data) return null;

  const byId = new Map(data.map((row) => [String(row.id), row]));
  const rows = ids.flatMap((id) => {
    const row = byId.get(id);
    return row?.title?.trim() && (row.status === 'pending' || row.status === 'closed') ? [row] : [];
  });
  const totals = await getParticipationTotalsBatch(rows.map((row) => row.id), { aggregateOnly: true });
  return rows.map((row) => ({
    ...mapDbRowToListItem(row, totals[row.id]),
    labels: normalizeAiLabels(row.ai_labels),
  }));
}

async function getCachedIssueOverlays(
  issueIds: string[],
  listNumericStatusById: Record<string, number> = {},
  listInnstillingById: Record<string, { innstilling_id?: number; innstilling_kode?: number }> = {},
): Promise<
  Record<
    string,
    {
      status: SakTreatmentStatus;
      votingDaysLeft: number | null;
      votingOpen: boolean;
      lastUpdatedAt: string | null;
    }
  >
> {
  const result: Record<
    string,
    {
      status: SakTreatmentStatus;
      votingDaysLeft: number | null;
      votingOpen: boolean;
      lastUpdatedAt: string | null;
    }
  > = {};

  if (issueIds.length === 0 || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return result;
  }

  try {
    const service = getServiceSupabase();
    const chunkSize = 200;
    const now = Date.now();

    for (let i = 0; i < issueIds.length; i += chunkSize) {
      const chunk = issueIds.slice(i, i + chunkSize);
      const { data, error } = await service
        .from('stortinget_issues')
        .select('id, status, ferdigbehandlet, voting_closes_at, last_updated_at')
        .in('id', chunk);

      if (error || !data) continue;

      for (const row of data) {
        const status = resolveSakStatusFromSources({
          ferdigbehandlet: row.ferdigbehandlet,
          cachedStatus: row.status,
          numericStatus: listNumericStatusById[String(row.id)],
          listInnstilling: listInnstillingById[String(row.id)],
        });

        let votingDaysLeft: number | null = null;
        let votingOpen = status !== 'closed';

        if (row.voting_closes_at) {
          const closesMs = new Date(row.voting_closes_at).getTime();
          if (closesMs <= now) {
            votingOpen = false;
            votingDaysLeft = 0;
          } else {
            votingOpen = status !== 'closed';
            votingDaysLeft = Math.max(1, Math.ceil((closesMs - now) / 86_400_000));
          }
        }

        result[String(row.id)] = {
          status,
          votingDaysLeft,
          votingOpen,
          lastUpdatedAt: row.last_updated_at ?? null,
        };
      }
    }
  } catch (e) {
    console.error('Failed to fetch cached issue overlays:', e);
  }

  return result;
}

function applyOverlaysToSaker(
  saker: SakListItem[],
  overlays: Awaited<ReturnType<typeof getCachedIssueOverlays>>,
) {
  for (const sak of saker) {
    const cached = overlays[sak.id];
    if (!cached) continue;
    sak.status = cached.status;
    sak.votingOpen = cached.votingOpen;
    sak.votingDaysLeft = cached.votingDaysLeft;
    if (cached.lastUpdatedAt) {
      sak.lastUpdatedAt = cached.lastUpdatedAt;
      if (!sak.date) {
        sak.date = cached.lastUpdatedAt.split('T')[0];
      }
    }
  }
}

/** Merge live list-export status codes so stale detail_json cannot show "Under behandling". */
async function applyLiveListExportStatuses(saker: SakListItem[]): Promise<SakListItem[]> {
  if (!canRefreshFromStortingetApi() || saker.length === 0) {
    return saker;
  }

  try {
    const rawSaker = await fetchRawSakerFromStortinget();
    const rawById = new Map(rawSaker.map((sak) => [String(sak.id), sak]));

    for (const item of saker) {
      const raw = rawById.get(item.id);
      if (!raw) continue;
      item.stortingetNumericStatus = raw.status;
      item.listInnstilling = {
        innstilling_id: raw.innstilling_id,
        innstilling_kode: raw.innstilling_kode,
      };
      const presentation = mapSakPresentation({
        korttittel: raw.korttittel,
        tittel: raw.tittel,
        henvisning: raw.henvisning,
        dokumentgruppe: raw.dokumentgruppe,
        emneNavn: raw.emne_liste?.[0]?.navn,
      });
      item.title = presentation.title || raw.korttittel || raw.tittel || item.title;
      item.summary = presentation.summary;
      item.henvisning = presentation.henvisning;
      item.status = resolveSakListStatus({
        numericStatus: raw.status,
      });
    }

    await enrichSakerList(saker);
  } catch (error) {
    console.error('applyLiveListExportStatuses error:', error);
  }

  return saker;
}

export async function enrichSakerList(saker: SakListItem[]): Promise<SakListItem[]> {
  const issueIds = saker.map((sak) => sak.id);
  const listNumericStatusById = Object.fromEntries(
    saker.flatMap((sak) =>
      typeof sak.stortingetNumericStatus === 'number' ? [[sak.id, sak.stortingetNumericStatus]] : [],
    ),
  );
  const listInnstillingById = Object.fromEntries(
    saker.flatMap((sak) => (sak.listInnstilling ? [[sak.id, sak.listInnstilling]] : [])),
  );
  const [overlays, voteTotals] = await Promise.all([
    getCachedIssueOverlays(issueIds, listNumericStatusById, listInnstillingById),
    getParticipationTotalsBatch(issueIds),
  ]);

  applyOverlaysToSaker(saker, overlays);

  for (const sak of saker) {
    if (voteTotals[sak.id]) {
      sak.votes = voteTotals[sak.id];
    }
  }

  return saker;
}

async function getVoteTotals(issueIds: string[]): Promise<Record<string, SakVoteTotals>> {
  return getParticipationTotalsBatch(issueIds);
}

async function readSakerListFromDbUncached(): Promise<{ items: SakListItem[]; stale: boolean } | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  const baseSelect =
    'id, title, summary, status, ferdigbehandlet, voting_closes_at, last_updated_at, last_synced_at, sak_kind, henvisning, dokumentgruppe';

  try {
    const service = getServiceSupabase();
    let data: DbIssueRow[] | null = null;
    let error: { message?: string } | null = null;

    const withCategory = await service
      .from('stortinget_issues')
      .select(`${baseSelect}, category`)
      .not('title', 'is', null)
      .order('last_synced_at', { ascending: false, nullsFirst: false })
      .limit(DB_LIST_LIMIT);

    if (withCategory.error?.message?.includes('category')) {
      const withoutCategory = await service
        .from('stortinget_issues')
        .select(baseSelect)
        .not('title', 'is', null)
        .order('last_synced_at', { ascending: false, nullsFirst: false })
        .limit(DB_LIST_LIMIT);
      data = (withoutCategory.data as DbIssueRow[] | null) ?? null;
      error = withoutCategory.error;
    } else {
      data = (withCategory.data as DbIssueRow[] | null) ?? null;
      error = withCategory.error;
    }

    if (error || !data || data.length < MIN_DB_LIST_COUNT) {
      return null;
    }

    const rows = data as DbIssueRow[];
    const latestSync = rows.reduce((max, row) => {
      const syncedAt = row.last_synced_at ? new Date(row.last_synced_at).getTime() : 0;
      return Math.max(max, syncedAt);
    }, 0);
    const stale = latestSync === 0 || Date.now() - latestSync > LIST_CACHE_MAX_AGE_MS;

    const voteTotals = await getVoteTotals(rows.map((row) => row.id));
    const items = rows.map((row) => mapDbRowToListItem(row, voteTotals[row.id] ?? EMPTY_VOTES));

    return { items, stale };
  } catch (e) {
    console.error('Failed to read saker list from DB:', e);
    return null;
  }
}

async function readSakerListFromDb(): Promise<{ items: SakListItem[]; stale: boolean } | null> {
  if (isProductionBuild()) {
    return null;
  }

  return withTimeout(readSakerListFromDbUncached(), 12_000, null);
}

const getCachedSakerListFromDb = unstable_cache(
  async () => readSakerListFromDb(),
  ['stortinget-saker-db-list'],
  { revalidate: 1800, tags: ['stortinget-saker'] },
);

export async function fetchRawSakerFromStortinget(): Promise<StortingetSak[]> {
  if (rawSakerMemoryCache && rawSakerMemoryCache.expiresAt > Date.now()) {
    return rawSakerMemoryCache.items;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const res = await fetch(
      stortingetUrl('/eksport/saker', {
        stortingssesjonid: STORTINGET_ACTIVE_SESSION_ID,
        format: 'json' satisfies StortingetFormat,
      }),
      {
        next: {
          revalidate: STORTINGET_RAW_SAKER_FETCH_REVALIDATE_SECONDS,
          tags: ['stortinget-saker'],
        },
        signal: controller.signal,
      },
    );

    if (!res.ok) {
      throw new Error('Failed to fetch saker from Stortinget');
    }

    const data = (await res.json()) as { saker_liste?: StortingetSak[] };
    const items = data.saker_liste ?? [];
    if (items.length > 0) {
      rawSakerMemoryCache = {
        items,
        expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
      };
    }
    return items;
  } finally {
    clearTimeout(timeout);
  }
}

/** Live list-export status/innstilling for one sak — same inputs the list overlay uses. */
export async function getLiveListExportFields(sakId: string): Promise<{
  numericStatus?: number;
  listInnstilling?: { innstilling_id?: number; innstilling_kode?: number };
} | null> {
  if (isProductionBuild()) {
    return null;
  }

  const cached = readMemoryListCache()?.find((sak) => sak.id === String(sakId));
  if (cached && typeof cached.stortingetNumericStatus === 'number') {
    return {
      numericStatus: cached.stortingetNumericStatus,
      listInnstilling: cached.listInnstilling,
    };
  }

  try {
    const raw = await fetchRawSakerFromStortinget();
    const sak = raw.find((item) => String(item.id) === String(sakId));
    if (!sak) return null;
    return {
      numericStatus: sak.status,
      listInnstilling: {
        innstilling_id: sak.innstilling_id,
        innstilling_kode: sak.innstilling_kode,
      },
    };
  } catch {
    return null;
  }
}

type PersistListRow = {
  id: string;
  title: string;
  summary: string | null;
  status: string;
  ferdigbehandlet: boolean | null;
  category: string | null;
  sak_kind: string | null;
  henvisning: string | null;
  dokumentgruppe: number | null;
  last_synced_at: string;
  last_updated_at: string;
};

function persistRowChanged(
  existing: {
    title: string | null;
    summary: string | null;
    status: string | null;
    ferdigbehandlet?: boolean | null;
    category: string | null;
    sak_kind: string | null;
    henvisning: string | null;
    dokumentgruppe: number | null;
    last_updated_at: string | null;
  },
  next: PersistListRow,
): boolean {
  return (
    existing.title !== next.title ||
    existing.summary !== next.summary ||
    existing.status !== next.status ||
    (existing.ferdigbehandlet ?? null) !== next.ferdigbehandlet ||
    existing.category !== next.category ||
    existing.sak_kind !== next.sak_kind ||
    existing.henvisning !== next.henvisning ||
    existing.dokumentgruppe !== next.dokumentgruppe ||
    existing.last_updated_at !== next.last_updated_at
  );
}

export async function persistSakerListToDb(items: SakListItem[]): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || items.length === 0) {
    return;
  }

  const service = getServiceSupabase();
  const now = new Date().toISOString();
  const chunkSize = 100;

  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const chunkIds = chunk.map((item) => item.id);
    const { data: existingRows } = await service
      .from('stortinget_issues')
      .select(
        'id, title, summary, status, category, sak_kind, henvisning, dokumentgruppe, last_updated_at, ferdigbehandlet',
      )
      .in('id', chunkIds);

    const existingById = new Map((existingRows ?? []).map((row) => [row.id, row]));
    const toUpsert = chunk
      .map((item) => {
        const existing = existingById.get(item.id);
        const { status, ferdigbehandlet } = buildListSyncStatusFields({
          existingFerdigbehandlet: existing?.ferdigbehandlet,
          existingStatus: existing?.status,
          fallbackStatus: item.status,
          numericStatus: item.stortingetNumericStatus,
          listInnstilling: item.listInnstilling,
        });

        return {
          id: item.id,
          title: item.title,
          summary: item.summary || null,
          status,
          ferdigbehandlet,
          category: item.category || null,
          sak_kind: item.sakKind,
          henvisning: item.henvisning,
          dokumentgruppe: item.dokumentgruppe,
          last_synced_at: now,
          last_updated_at: item.lastUpdatedAt ?? (item.date ? `${item.date}T00:00:00.000Z` : now),
        };
      })
      .filter((row) => {
        const existing = existingById.get(row.id);
        return !existing || persistRowChanged(existing, row);
      });

    if (toUpsert.length === 0) {
      continue;
    }

    const { error } = await service.from('stortinget_issues').upsert(toUpsert, { onConflict: 'id' });

    if (error) {
      console.error('persistSakerListToDb chunk error:', error);
    }
  }
}

let refreshInFlight: Promise<SakListItem[] | null> | null = null;

export async function refreshSakerListFromStortinget(opts?: {
  includeAll?: boolean;
}): Promise<SakListItem[] | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const rawSaker = await fetchRawSakerFromStortinget();
      const filtered = opts?.includeAll
        ? rawSaker
        : rawSaker.filter((sak) =>
            isDebattSak({
              korttittel: sak.korttittel,
              tittel: sak.tittel,
              henvisning: sak.henvisning,
              dokumentgruppe: sak.dokumentgruppe,
            }),
          );

      const saker = filtered.map((sak) => mapStortingetSakToListItem(sak));
      await enrichSakerList(saker);
      await persistSakerListToDb(saker);
      return saker;
    } catch (error) {
      console.error('refreshSakerListFromStortinget error:', error);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export type GetSakerCacheOpts = {
  includeAll?: boolean;
  preferDb?: boolean;
  forceRefresh?: boolean;
  /** During `next build`, read sak list from DB only (never Stortinget). */
  allowBuildDb?: boolean;
  /** @internal Injected by unit tests — not used in production call sites. */
  _readDbUncached?: () => Promise<{ items: SakListItem[]; stale: boolean } | null>;
};

function withTimeout<T>(promise: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

async function queryPopularRowsFromDb(): Promise<DbIssueRow[]> {
  const service = getServiceSupabase();
  const baseSelect =
    'id, title, summary, status, ferdigbehandlet, voting_closes_at, last_updated_at, last_synced_at, sak_kind, henvisning, dokumentgruppe';

  const withCategory = await service
    .from('stortinget_issues')
    .select(`${baseSelect}, category`)
    .not('sak_kind', 'is', null)
    .order('last_updated_at', { ascending: false, nullsFirst: false })
    .limit(60);

  if (withCategory.error?.message?.includes('category')) {
    const withoutCategory = await service
      .from('stortinget_issues')
      .select(baseSelect)
      .not('sak_kind', 'is', null)
      .order('last_updated_at', { ascending: false, nullsFirst: false })
      .limit(60);
    return (withoutCategory.data as DbIssueRow[] | null) ?? [];
  }

  if (withCategory.error) {
    return [];
  }

  return (withCategory.data as DbIssueRow[] | null) ?? [];
}

function sortPopularSaker(items: SakListItem[]): SakListItem[] {
  const engaged = items.filter((item) => (item.votes?.total ?? 0) > 0);
  const pool = engaged.length > 0 ? engaged : items;
  return [...pool].sort((a, b) => {
    const aOpen = a.status === 'pending' ? 1 : 0;
    const bOpen = b.status === 'pending' ? 1 : 0;
    if (bOpen !== aOpen) return bOpen - aOpen;

    const voteDiff = (b.votes?.total ?? 0) - (a.votes?.total ?? 0);
    if (voteDiff !== 0) return voteDiff;

    return (b.date || '').localeCompare(a.date || '');
  });
}

/**
 * Popular saker for landing/forum previews.
 * Prefers vote totals from DB/memory, then falls back to the live/cached
 * Stortinget list so the marketing surface never goes blank when DB is down.
 */
export async function getPopularSaker(limit = 10): Promise<SakListItem[]> {
  const cappedLimit = Math.min(Math.max(limit, 1), 20);
  const popularMemory = readPopularMemoryCache();
  if (popularMemory?.length) {
    return popularMemory.slice(0, cappedLimit);
  }

  const memory = readMemoryListCache();
  if (memory?.length) {
    const popular = sortPopularSaker(memory).slice(0, cappedLimit);
    writePopularMemoryCache(popular);
    return popular;
  }

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const rows = await withTimeout(queryPopularRowsFromDb(), 8_000, []);
      if (rows.length > 0) {
        const voteTotals = await withTimeout(getVoteTotals(rows.map((row) => row.id)), 8_000, {});
        const popular = sortPopularSaker(
          rows.map((row) => mapDbRowToListItem(row, voteTotals[row.id] ?? EMPTY_VOTES)),
        ).slice(0, cappedLimit);

        writePopularMemoryCache(popular);
        return popular;
      }
    } catch (error) {
      console.error('getPopularSaker db error:', error);
    }
  }

  try {
    const list = await getSakerWithCache({ preferDb: true });
    const popular = sortPopularSaker(list).slice(0, cappedLimit);
    writePopularMemoryCache(popular);
    return popular;
  } catch (error) {
    console.error('getPopularSaker fallback error:', error);
    return [];
  }
}

export async function getSakerWithCache(opts?: GetSakerCacheOpts): Promise<SakListItem[]> {
  if (isProductionBuild()) {
    if (opts?.allowBuildDb) {
      const readDb = opts._readDbUncached ?? readSakerListFromDbUncached;
      try {
        return (await withTimeout(readDb(), 12_000, null))?.items ?? [];
      } catch (error) {
        console.error('getSakerWithCache build-phase DB read error:', error);
        return [];
      }
    }
    return [];
  }

  const preferDb = opts?.preferDb !== false;

  if (!opts?.forceRefresh) {
    const memory = readMemoryListCache();
    if (memory) {
      return applyLiveListExportStatuses(memory);
    }
  }

  if (!opts?.forceRefresh && preferDb) {
    const cached = await getCachedSakerListFromDb();
    if (cached?.items.length) {
      const items = await applyLiveListExportStatuses(cached.items);
      writeMemoryListCache(items);
      return items;
    }
  }

  if (!canRefreshFromStortingetApi()) {
    const fallback = await getCachedSakerListFromDb();
    const items = fallback?.items ?? [];
    writeMemoryListCache(items);
    return items;
  }

  const refreshed = await refreshSakerListFromStortinget({ includeAll: opts?.includeAll });
  if (refreshed?.length) {
    writeMemoryListCache(refreshed);
    return refreshed;
  }

  const fallback = await readSakerListFromDb();
  const items = fallback?.items ?? [];
  writeMemoryListCache(items);
  return items;
}
