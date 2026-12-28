export const OFFLINE_SAK_DB_NAME = 'fm-offline-saker-v1';
export const OFFLINE_SAK_DB_VERSION = 1;
export const OFFLINE_SAK_OBJECT_STORE = 'recent';

export const OFFLINE_SAK_MAX_RECENTS = 50;

export const OFFLINE_SAK_ALLOWED_KEYS = ['id', 'title', 'content', 'openedAt'] as const;

export type OfflineSakRecord = {
  id: string;
  title: string;
  content: string;
  openedAt: number;
};

const ALLOWED_KEY_SET = new Set<string>(OFFLINE_SAK_ALLOWED_KEYS);

export function assertOfflineSakRecordShape(value: unknown): value is OfflineSakRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_KEY_SET.has(key)) return false;
  }
  return (
    typeof record.id === 'string' &&
    record.id.trim().length > 0 &&
    typeof record.title === 'string' &&
    record.title.trim().length > 0 &&
    typeof record.content === 'string' &&
    record.content.length > 0 &&
    typeof record.openedAt === 'number' &&
    Number.isFinite(record.openedAt)
  );
}

/** Move `incoming` to front, dedupe by id, keep at most `max` items (newest first). */
export function upsertOfflineSakRecords(
  existing: OfflineSakRecord[],
  incoming: OfflineSakRecord,
  max = OFFLINE_SAK_MAX_RECENTS,
): OfflineSakRecord[] {
  const withoutDup = existing.filter((item) => item.id !== incoming.id);
  const next = [incoming, ...withoutDup].sort((a, b) => b.openedAt - a.openedAt);
  return next.slice(0, max);
}