import { INTERESSE_SIGNAL_STALE_AFTER_HOURS } from '@/lib/admin/oppfanget/interesse-signaler/config';
import type {
  InteresseAggregatRow,
  InteresseGroupView,
  InteresseRunView,
  InteresseSignalerPayload,
  InteresseTopicView,
} from '@/lib/admin/oppfanget/interesse-signaler/types';

const MS_PER_HOUR = 3_600_000;
const TREND_TARGET_MS = 24 * MS_PER_HOUR;

export type InteresseFetchMeta = {
  rowCount: number;
  limit: number;
  hasNextCursor: boolean;
};

function runAtMs(row: InteresseAggregatRow): number {
  return new Date(row.runAt).getTime();
}

function sortRows(rows: InteresseAggregatRow[]): InteresseAggregatRow[] {
  return rows.slice().sort((a, b) => {
    const byRun = runAtMs(b) - runAtMs(a);
    if (byRun !== 0) return byRun;
    const rankA = a.rank ?? 9999;
    const rankB = b.rank ?? 9999;
    if (rankA !== rankB) return rankA - rankB;
    return a.topic.localeCompare(b.topic, 'nb');
  });
}

function groupByRunKey(rows: InteresseAggregatRow[]): Map<string, InteresseAggregatRow[]> {
  const map = new Map<string, InteresseAggregatRow[]>();
  for (const row of rows) {
    const list = map.get(row.runKey) ?? [];
    list.push(row);
    map.set(row.runKey, list);
  }
  return map;
}

function orderedRunKeys(groups: Map<string, InteresseAggregatRow[]>): string[] {
  return [...groups.entries()]
    .map(([runKey, list]) => ({
      runKey,
      runAt: Math.max(...list.map(runAtMs)),
    }))
    .sort((a, b) => b.runAt - a.runAt)
    .map((entry) => entry.runKey);
}

function possiblyIncompleteRun(
  rows: InteresseAggregatRow[],
  runKey: string,
  meta: InteresseFetchMeta,
): boolean {
  if (!meta.hasNextCursor || meta.rowCount < meta.limit) return false;
  if (rows.length === 0) return false;
  const oldestRunKey = rows[rows.length - 1]?.runKey;
  return oldestRunKey === runKey;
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

function pickTrendRunKey(
  runKeys: string[],
  groups: Map<string, InteresseAggregatRow[]>,
  latestKey: string,
): string | null {
  const latestRows = groups.get(latestKey) ?? [];
  const latestAt = Math.max(...latestRows.map(runAtMs));
  if (!Number.isFinite(latestAt)) return null;

  let best: { runKey: string; distance: number } | null = null;
  for (const runKey of runKeys) {
    if (runKey === latestKey) continue;
    const rows = groups.get(runKey) ?? [];
    const runAt = Math.max(...rows.map(runAtMs));
    if (!Number.isFinite(runAt)) continue;
    const distance = Math.abs(runAt - (latestAt - TREND_TARGET_MS));
    if (!best || distance < best.distance) {
      best = { runKey, distance };
    }
  }
  return best?.runKey ?? null;
}

function buildRunView(
  runKey: string,
  runRows: InteresseAggregatRow[],
  allRowsSorted: InteresseAggregatRow[],
  comparisonRows: InteresseAggregatRow[] | null,
  meta: InteresseFetchMeta,
): InteresseRunView {
  const runAt = runRows.map((row) => row.runAt).sort().at(-1) ?? runRows[0]?.runAt ?? '';
  const empty = runRows.some((row) => row.kind === 'run_empty');
  return {
    runKey,
    runAt,
    possiblyIncomplete: possiblyIncompleteRun(allRowsSorted, runKey, meta),
    empty,
    topics: empty ? [] : topicsForRun(runRows, comparisonRows),
    groups: empty ? [] : groupsForRun(runRows, comparisonRows),
  };
}

export function isInteresseSnapshotStale(runAtIso: string | null, nowMs: number = Date.now()): boolean {
  if (!runAtIso) return true;
  const runAt = new Date(runAtIso).getTime();
  if (!Number.isFinite(runAt)) return true;
  return nowMs - runAt > INTERESSE_SIGNAL_STALE_AFTER_HOURS * MS_PER_HOUR;
}

export function aggregateInteresseSignaler(
  rawRows: InteresseAggregatRow[],
  meta: InteresseFetchMeta,
  options: {
    formatOslo: (iso: string) => string | null;
    nowMs?: number;
  },
): InteresseSignalerPayload {
  const sorted = sortRows(rawRows);
  if (sorted.length === 0) {
    return {
      collectedAtIso: null,
      collectedAtOslo: null,
      stale: true,
      signalNote: 'Interessesignal, ikke offentlig mening',
      windowHours: 48,
      unavailable: false,
      latestRun: null,
      trendRunAtIso: null,
    };
  }

  const groups = groupByRunKey(sorted);
  const runKeys = orderedRunKeys(groups);
  const latestKey = runKeys[0];
  if (!latestKey) {
    return {
      collectedAtIso: null,
      collectedAtOslo: null,
      stale: true,
      signalNote: sorted[0]?.signalNote ?? 'Interessesignal, ikke offentlig mening',
      windowHours: sorted[0]?.windowHours ?? 48,
      unavailable: false,
      latestRun: null,
      trendRunAtIso: null,
    };
  }

  const trendKey = pickTrendRunKey(runKeys, groups, latestKey);
  const comparisonRows = trendKey ? groups.get(trendKey) ?? null : null;
  const latestRun = buildRunView(
    latestKey,
    groups.get(latestKey) ?? [],
    sorted,
    comparisonRows,
    meta,
  );

  const trendRunAtIso = comparisonRows
    ? comparisonRows.map((row) => row.runAt).sort().at(-1) ?? null
    : null;

  const windowHours = sorted.find((row) => row.runKey === latestKey)?.windowHours ?? 48;
  const signalNote = sorted.find((row) => row.runKey === latestKey)?.signalNote ?? 'Interessesignal, ikke offentlig mening';

  return {
    collectedAtIso: latestRun.runAt,
    collectedAtOslo: options.formatOslo(latestRun.runAt),
    stale: isInteresseSnapshotStale(latestRun.runAt, options.nowMs),
    signalNote,
    windowHours,
    unavailable: false,
    latestRun,
    trendRunAtIso,
  };
}