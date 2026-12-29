import type { InteresseAggregatKind, InteresseAggregatRow } from '@/lib/admin/oppfanget/interesse-signaler/types';
import { INTERESSE_SIGNAL_DEFAULT_NOTE } from '@/lib/admin/oppfanget/interesse-signaler/config';
import { parseInteresseSakerJson } from '@/lib/admin/oppfanget/interesse-signaler/parse-saker-json';

const KINDS: InteresseAggregatKind[] = ['topic', 'ai_group', 'run_empty', 'fag_sak'];

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function readBool(value: unknown): boolean {
  if (value === true || value === 1 || value === '1' || value === 'true') return true;
  return false;
}

function readKind(value: unknown): InteresseAggregatKind | null {
  const raw = readString(value);
  if (KINDS.includes(raw as InteresseAggregatKind)) return raw as InteresseAggregatKind;
  return null;
}

function rowPayload(record: Record<string, unknown>): Record<string, unknown> {
  const nested = record.data;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return { ...record, ...(nested as Record<string, unknown>) };
  }
  return record;
}

export function parseInteresseAggregatRow(raw: unknown): InteresseAggregatRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = rowPayload(raw as Record<string, unknown>);
  const kind = readKind(record.kind);
  const runKey = readString(record.run_key);
  const runAt = readString(record.run_at);
  if (!kind || !runKey || !runAt) return null;

  const rankRaw = record.rank;
  const rank =
    rankRaw === null || rankRaw === undefined || rankRaw === ''
      ? null
      : readNumber(rankRaw);

  const windowHours = readNumber(record.window_hours) || 48;
  const signalNote = readString(record.signal_note) || INTERESSE_SIGNAL_DEFAULT_NOTE;

  const readOptionalCount = (key: string): number | null => {
    const raw = record[key];
    if (raw === null || raw === undefined || raw === '') return null;
    const n = readNumber(raw);
    return n > 0 ? n : null;
  };

  return {
    n8nId: readString(record.id) || null,
    createdAt: readString(record.createdAt) || null,
    updatedAt: readString(record.updatedAt) || null,
    runKey,
    runAt,
    kind,
    topic: readString(record.topic),
    blueskyPosts: readNumber(record.bluesky_posts),
    blueskyEngagement: readNumber(record.bluesky_engagement),
    newsItems: readNumber(record.news_items),
    newsSources: readNumber(record.news_sources),
    fagmedierItems: readOptionalCount('fagmedier_items'),
    etatItems: readOptionalCount('etat_items'),
    interesseorganisasjonItems: readOptionalCount('interesseorganisasjon_items'),
    omrade: readString(record.omrade) || null,
    kildetype: readString(record.kildetype) || null,
    interestScore: readNumber(record.interest_score),
    aiGroup: readString(record.ai_group) || null,
    aiOk: readBool(record.ai_ok),
    rank,
    windowHours,
    signalNote,
    sakerArticles:
      kind === 'fag_sak'
        ? parseInteresseSakerJson(record.saker_json ?? record.sakerJson)
        : [],
  };
}

export function parseInteresseAggregatRows(rawRows: unknown[]): InteresseAggregatRow[] {
  const parsed: InteresseAggregatRow[] = [];
  for (const raw of rawRows) {
    const row = parseInteresseAggregatRow(raw);
    if (row) parsed.push(row);
  }
  return parsed;
}