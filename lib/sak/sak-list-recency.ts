import type { SakListItem } from '@/lib/stortinget';

const ISO_DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseTimestampMs(value: string | null | undefined): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/** Sort key from calendar date when full timestamptz is unavailable (midday UTC). */
export function sakListItemDateOnlySortMs(dateOnly: string): number | null {
  const trimmed = dateOnly.trim();
  if (!trimmed) return null;
  const match = ISO_DATE_ONLY.exec(trimmed);
  if (match) {
    const year = Number.parseInt(match[1]!, 10);
    const month = Number.parseInt(match[2]!, 10);
    const day = Number.parseInt(match[3]!, 10);
    return Date.UTC(year, month - 1, day, 12, 0, 0, 0);
  }
  return parseTimestampMs(trimmed);
}

/** Recency for «Nyeste»-sortering: full `last_updated_at`, else calendar `date`. */
export function sakListItemRecencyMs(item: SakListItem): number | null {
  const fromUpdated = parseTimestampMs(item.lastUpdatedAt ?? undefined);
  if (fromUpdated !== null) return fromUpdated;
  return sakListItemDateOnlySortMs(item.date);
}

export function compareSakListItemIdDesc(a: SakListItem, b: SakListItem): number {
  const aDigits = /^\d+$/.test(a.id);
  const bDigits = /^\d+$/.test(b.id);
  if (aDigits && bDigits) {
    const aNum = BigInt(a.id);
    const bNum = BigInt(b.id);
    if (aNum > bNum) return -1;
    if (aNum < bNum) return 1;
    return 0;
  }
  return b.id.localeCompare(a.id, 'nb');
}

/** Newest first; missing dates last (NULLS LAST); stable tie-breaker on id. */
export function compareSakListItemsByRecencyDesc(a: SakListItem, b: SakListItem): number {
  const aMs = sakListItemRecencyMs(a);
  const bMs = sakListItemRecencyMs(b);
  const aHas = aMs !== null;
  const bHas = bMs !== null;
  if (!aHas && !bHas) return compareSakListItemIdDesc(a, b);
  if (!aHas) return 1;
  if (!bHas) return -1;
  if (bMs !== aMs) return bMs - aMs;
  return compareSakListItemIdDesc(a, b);
}