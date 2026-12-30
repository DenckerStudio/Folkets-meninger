import { NYHETSBREV_SCHEMA_VERSION, type NyhetsbrevDraftItem, type NyhetsbrevWeeklySources } from '@/lib/admin/nyhetsbrev/types';
export function parseNyhetsbrevWeeklySources(raw: unknown): NyhetsbrevWeeklySources | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (row.schemaVersion !== NYHETSBREV_SCHEMA_VERSION) return null;
  if (row.generator !== 'fm-admin-weekly-auto') return null;
  if (typeof row.windowStartIso !== 'string' || typeof row.windowEndIso !== 'string') return null;
  if (typeof row.windowLabel !== 'string') return null;
  if (!Array.isArray(row.blocks) || !row.stats || typeof row.stats !== 'object') return null;
  return row as NyhetsbrevWeeklySources;
}

export function parseNyhetsbrevItems(raw: unknown): NyhetsbrevDraftItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => (row && typeof row === 'object' ? (row as NyhetsbrevDraftItem) : null))
    .filter(
      (item): item is NyhetsbrevDraftItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.blockId === 'string'),
    );
}

export function isFmAdminAutoNyhetsbrevRow(input: {
  generationFingerprint: string | null;
  weeklySources: unknown;
}): boolean {
  return (
    Boolean(input.generationFingerprint?.includes('auto-v2:')) ||
    Boolean(parseNyhetsbrevWeeklySources(input.weeklySources))
  );
}