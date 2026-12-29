import { INTERESSE_SIGNAL_STALE_AFTER_HOURS } from '@/lib/admin/oppfanget/interesse-signaler/config';
import { parseFagSakAiGroupMeta } from '@/lib/admin/oppfanget/interesse-signaler/parse-fag-sak-meta';
import type {
  InteresseAggregatRow,
  InteresseFagSakView,
  InteresseGroupView,
  InteresseRunView,
  InteresseSignalerPayload,
  InteresseTopicView,
} from '@/lib/admin/oppfanget/interesse-signaler/types';

const MS_PER_HOUR = 3_600_000;
const TREND_MIN_HOURS_BEFORE = 18;
const TREND_MAX_HOURS_BEFORE = 30;
const TREND_IDEAL_HOURS_BEFORE = 24;

export type InteresseFetchMeta = {
  rowCount: number;
  limit: number;
  hasNextCursor: boolean;
};

function runAtMs(runAt: string): number {
  return new Date(runAt).getTime();
}

function sortRows(rows: InteresseAggregatRow[]): InteresseAggregatRow[] {
  return rows.slice().sort((a, b) => {
    const byRun = runAtMs(b.runAt) - runAtMs(a.runAt);
    if (byRun !== 0) return byRun;
    const rankA = a.rank ?? 9999;
    const rankB = b.rank ?? 9999;
    if (rankA !== rankB) return rankA - rankB;
    return a.topic.localeCompare(b.topic, 'nb');
  });
}

/** Grupper på full `run_at`, ikke minutt-nivå `run_key`. */
export function groupInteresseRowsByRunAt(rows: InteresseAggregatRow[]): Map<string, InteresseAggregatRow[]> {
  const map = new Map<string, InteresseAggregatRow[]>();
  for (const row of rows) {
    const list = map.get(row.runAt) ?? [];
    list.push(row);
    map.set(row.runAt, list);
  }
  return map;
}

function orderedRunAts(groups: Map<string, InteresseAggregatRow[]>): string[] {
  return [...groups.keys()].sort((a, b) => runAtMs(b) - runAtMs(a));
}

/** Eldste `run_at` i sortert liste (sidste rad = lavest tid). */
export function oldestRunAtInSortedRows(rows: InteresseAggregatRow[]): string | null {
  if (rows.length === 0) return null;
  return rows[rows.length - 1]?.runAt ?? null;
}

/**
 * Fjerner eldste kjøring når paginering kuttes ved sidegrensen (kan ikke brukes til trend).
 */
export function dropOldestRunIfPaginatedBoundary(
  rows: InteresseAggregatRow[],
  meta: InteresseFetchMeta,
): { rows: InteresseAggregatRow[]; excludedFromTrend: Set<string> } {
  const excludedFromTrend = new Set<string>();
  if (!meta.hasNextCursor || meta.rowCount < meta.limit || rows.length === 0) {
    return { rows, excludedFromTrend };
  }
  const oldest = oldestRunAtInSortedRows(sortRows(rows));
  if (!oldest) return { rows, excludedFromTrend };
  excludedFromTrend.add(oldest);
  const kept = rows.filter((row) => row.runAt !== oldest);
  return { rows: kept, excludedFromTrend };
}

function possiblyIncompleteRun(
  rows: InteresseAggregatRow[],
  runAt: string,
  meta: InteresseFetchMeta,
): boolean {
  if (!meta.hasNextCursor || meta.rowCount < meta.limit) return false;
  if (rows.length === 0) return false;
  const oldest = oldestRunAtInSortedRows(rows);
  return oldest === runAt;
}

function delta(current: number, prior: number | undefined): number | null {
  if (prior === undefined) return null;
  return current - prior;
}

function topicsForRun(
  runRows: InteresseAggregatRow[],
  comparisonRows: InteresseAggregatRow[] | null,
): InteresseTopicView[] {
  const priorByTopic = new Map<string, InteresseAggregatRow>();
  for (const row of comparisonRows ?? []) {
    if (row.kind === 'topic' && row.topic) priorByTopic.set(row.topic, row);
  }

  return runRows
    .filter((row) => row.kind === 'topic' && row.topic.trim())
    .slice()
    .sort((a, b) => {
      const rankA = a.rank ?? 9999;
      const rankB = b.rank ?? 9999;
      if (rankA !== rankB) return rankA - rankB;
      return b.interestScore - a.interestScore;
    })
    .map((row, index) => {
      const prior = priorByTopic.get(row.topic);
      return {
        topic: row.topic,
        rank: row.rank ?? index + 1,
        interestScore: row.interestScore,
        blueskyPosts: row.blueskyPosts,
        blueskyEngagement: row.blueskyEngagement,
        newsItems: row.newsItems,
        newsSources: row.newsSources,
        fagmedierItems: row.fagmedierItems,
        etatItems: row.etatItems,
        interesseorganisasjonItems: row.interesseorganisasjonItems,
        omrade: row.omrade,
        kildetype: row.kildetype,
        aiGroup: row.aiGroup,
        trend: {
          interestScoreDelta: delta(row.interestScore, prior?.interestScore),
          blueskyPostsDelta: delta(row.blueskyPosts, prior?.blueskyPosts),
          newsItemsDelta: delta(row.newsItems, prior?.newsItems),
        },
      };
    });
}

function groupsForRun(
  runRows: InteresseAggregatRow[],
  comparisonRows: InteresseAggregatRow[] | null,
): InteresseGroupView[] {
  const priorByGroup = new Map<string, InteresseAggregatRow>();
  for (const row of comparisonRows ?? []) {
    if (row.kind === 'ai_group' && row.topic) priorByGroup.set(row.topic, row);
  }

  return runRows
    .filter((row) => row.kind === 'ai_group' && row.aiOk && row.topic.trim())
    .map((row) => {
      const members = row.aiGroup
        ? row.aiGroup.split(';').map((part) => part.trim()).filter(Boolean)
        : [];
      const prior = priorByGroup.get(row.topic);
      return {
        groupName: row.topic,
        memberTopics: members,
        interestScore: row.interestScore,
        blueskyPosts: row.blueskyPosts,
        blueskyEngagement: row.blueskyEngagement,
        newsItems: row.newsItems,
        trend: {
          interestScoreDelta: delta(row.interestScore, prior?.interestScore),
          blueskyPostsDelta: delta(row.blueskyPosts, prior?.blueskyPosts),
          newsItemsDelta: delta(row.newsItems, prior?.newsItems),
        },
      };
    })
    .sort((a, b) => b.interestScore - a.interestScore);
}

function fagSakerForRun(
  runRows: InteresseAggregatRow[],
  comparisonRows: InteresseAggregatRow[] | null,
): InteresseFagSakView[] {
  const priorByIssue = new Map<string, InteresseAggregatRow>();
  for (const row of comparisonRows ?? []) {
    if (row.kind === 'fag_sak' && row.topic) priorByIssue.set(row.topic, row);
  }

  return runRows
    .filter((row) => row.kind === 'fag_sak' && row.topic.trim())
    .slice()
    .sort((a, b) => {
      const rankA = a.rank ?? 9999;
      const rankB = b.rank ?? 9999;
      if (rankA !== rankB) return rankA - rankB;
      return b.interestScore - a.interestScore;
    })
    .map((row, index) => {
      const prior = priorByIssue.get(row.topic);
      const meta = parseFagSakAiGroupMeta(row.aiGroup);
      return {
        issueName: row.topic,
        rank: row.rank ?? index + 1,
        interestScore: row.interestScore,
        newsItems: row.newsItems,
        newsSources: row.newsSources,
        fagmedierItems: row.fagmedierItems,
        etatItems: row.etatItems,
        interesseorganisasjonItems: row.interesseorganisasjonItems,
        outlets: meta.outlets,
        dateFrom: meta.dateFrom,
        dateTo: meta.dateTo,
        topicCategory: meta.topicCategory,
        articles: row.sakerArticles,
        trend: {
          interestScoreDelta: delta(row.interestScore, prior?.interestScore),
          newsItemsDelta: delta(row.newsItems, prior?.newsItems),
        },
      };
    });
}

/** Kun kjøringer 18–30 timer før siste snapshot — brukes til «Endring siste døgn». */
export function pickTrendRunAt(
  runAts: string[],
  latestRunAt: string,
  excludedFromTrend: Set<string>,
): string | null {
  const latestAt = runAtMs(latestRunAt);
  if (!Number.isFinite(latestAt)) return null;

  let best: { runAt: string; distanceFrom24h: number } | null = null;
  for (const runAt of runAts) {
    if (runAt === latestRunAt) continue;
    if (excludedFromTrend.has(runAt)) continue;
    const at = runAtMs(runAt);
    if (!Number.isFinite(at)) continue;
    const hoursBefore = (latestAt - at) / MS_PER_HOUR;
    if (hoursBefore < TREND_MIN_HOURS_BEFORE || hoursBefore > TREND_MAX_HOURS_BEFORE) {
      continue;
    }
    const distanceFrom24h = Math.abs(hoursBefore - TREND_IDEAL_HOURS_BEFORE);
    if (!best || distanceFrom24h < best.distanceFrom24h) {
      best = { runAt, distanceFrom24h };
    }
  }
  return best?.runAt ?? null;
}

function buildRunView(
  runAt: string,
  runRows: InteresseAggregatRow[],
  allRowsSorted: InteresseAggregatRow[],
  comparisonRows: InteresseAggregatRow[] | null,
  meta: InteresseFetchMeta,
): InteresseRunView {
  const runKey = runRows[0]?.runKey ?? runAt;
  const empty = runRows.some((row) => row.kind === 'run_empty');
  return {
    runKey,
    runAt,
    possiblyIncomplete: possiblyIncompleteRun(allRowsSorted, runAt, meta),
    empty,
    topics: empty ? [] : topicsForRun(runRows, comparisonRows),
    groups: empty ? [] : groupsForRun(runRows, comparisonRows),
    fagSaker: empty ? [] : fagSakerForRun(runRows, comparisonRows),
  };
}

export function isInteresseSnapshotStale(runAtIso: string | null, nowMs: number = Date.now()): boolean {
  if (!runAtIso) return false;
  const runAt = new Date(runAtIso).getTime();
  if (!Number.isFinite(runAt)) return false;
  return nowMs - runAt > INTERESSE_SIGNAL_STALE_AFTER_HOURS * MS_PER_HOUR;
}

export function aggregateInteresseSignaler(
  rawRows: InteresseAggregatRow[],
  meta: InteresseFetchMeta,
  options: {
    formatOslo: (iso: string) => string | null;
    nowMs?: number;
    excludedFromTrend?: Set<string>;
  },
): InteresseSignalerPayload {
  const { rows: boundarySafeRows, excludedFromTrend: boundaryExcluded } =
    dropOldestRunIfPaginatedBoundary(rawRows, meta);
  const excludedFromTrend = new Set([...boundaryExcluded, ...(options.excludedFromTrend ?? [])]);
  const sorted = sortRows(boundarySafeRows);

  if (sorted.length === 0) {
    return {
      collectedAtIso: null,
      collectedAtOslo: null,
      stale: false,
      emptyTable: true,
      signalNote: 'Interessesignal, ikke offentlig mening',
      windowHours: 48,
      unavailable: false,
      latestRun: null,
      trendRunAtIso: null,
    };
  }

  const groups = groupInteresseRowsByRunAt(sorted);
  const runAts = orderedRunAts(groups);
  const latestRunAt = runAts[0];
  if (!latestRunAt) {
    return {
      collectedAtIso: null,
      collectedAtOslo: null,
      stale: false,
      emptyTable: true,
      signalNote: sorted[0]?.signalNote ?? 'Interessesignal, ikke offentlig mening',
      windowHours: sorted[0]?.windowHours ?? 48,
      unavailable: false,
      latestRun: null,
      trendRunAtIso: null,
    };
  }

  const trendRunAt = pickTrendRunAt(runAts, latestRunAt, excludedFromTrend);
  const comparisonRows = trendRunAt ? groups.get(trendRunAt) ?? null : null;
  const latestRun = buildRunView(
    latestRunAt,
    groups.get(latestRunAt) ?? [],
    sorted,
    comparisonRows,
    meta,
  );

  const windowHours = sorted.find((row) => row.runAt === latestRunAt)?.windowHours ?? 48;
  const signalNote =
    sorted.find((row) => row.runAt === latestRunAt)?.signalNote ??
    'Interessesignal, ikke offentlig mening';

  return {
    collectedAtIso: latestRun.runAt,
    collectedAtOslo: options.formatOslo(latestRun.runAt),
    stale: isInteresseSnapshotStale(latestRun.runAt, options.nowMs),
    emptyTable: false,
    signalNote,
    windowHours,
    unavailable: false,
    latestRun,
    trendRunAtIso: trendRunAt,
  };
}