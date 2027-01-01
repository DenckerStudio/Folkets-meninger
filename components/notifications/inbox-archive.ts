/** Archive is deliberately browser-local; the server only stores read_at. */
const LEGACY_KEY = 'fs-varsler-archived';

type ArchiveRecord = { ids: string[]; restored: string[] };
type StorageReader = Pick<Storage, 'getItem'>;
type ArchiveStorage = Pick<Storage, 'getItem' | 'setItem'>;

function key(userId: string) { return `${LEGACY_KEY}:${userId}`; }
function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}
function parse(value: string | null): unknown {
  try { return JSON.parse(value || 'null'); }
  catch { return null; }
}
function scoped(storage: StorageReader, userId: string): ArchiveRecord {
  const value = parse(storage.getItem(key(userId))) as Partial<ArchiveRecord> | null;
  return { ids: strings(value?.ids), restored: strings(value?.restored) };
}

export function readInboxArchive(storage: StorageReader, userId: string, currentIds: string[]): Set<string> {
  const record = scoped(storage, userId);
  const ids = new Set([...strings(parse(storage.getItem(LEGACY_KEY))), ...record.ids]);
  const restored = new Set(record.restored);
  // Only known rows returned by this authenticated request may enter the inbox.
  return new Set(currentIds.filter((id) => ids.has(id) && !restored.has(id)));
}

export function writeInboxArchive(storage: ArchiveStorage, userId: string, id: string, archive: boolean): void {
  const record = scoped(storage, userId);
  const ids = new Set(record.ids);
  const restored = new Set(record.restored);
  if (archive) { ids.add(id); restored.delete(id); }
  else { ids.delete(id); restored.add(id); }
  storage.setItem(key(userId), JSON.stringify({ ids: [...ids], restored: [...restored] }));
}
