import type { ShlinkShortUrlRow } from '@/lib/admin/shlink/shlink-admin-client';

/** Normaliserer URL for sammenligning ved gjenbruk av eksisterende Shlink-lenker. */
export function normalizeLongUrlForShlinkMatch(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    parsed.hash = '';
    let path = parsed.pathname.replace(/\/+$/, '');
    if (!path) path = '';
    parsed.pathname = path;
    return parsed.toString();
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function findShlinkShortUrlByLongUrl(
  shortUrls: ShlinkShortUrlRow[],
  longUrl: string,
): ShlinkShortUrlRow | null {
  const target = normalizeLongUrlForShlinkMatch(longUrl);
  if (!target) return null;
  for (const row of shortUrls) {
    if (normalizeLongUrlForShlinkMatch(row.longUrl) === target) {
      return row;
    }
  }
  return null;
}