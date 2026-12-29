import { extractIsoDateFromNorwegianDocumentText } from '@/lib/admin/research/sakssok/document-date';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

export const SAKSSOK_UNKNOWN_DATE_LABEL = 'Dato ukjent';

const STORTINGET_REF_DATE = /refs-(\d{4})\d{2}-(\d{2})-(\d{2})/i;

function isoFromParts(year: string, month: string, day: string): string | null {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return iso;
}

/** Prøv å hente ISO-dato fra URL, metadata eller dokumenttekst. */
export function resolveHitIsoDate(
  hit: SakssokSourceHit,
  options: { bodyText?: string } = {},
): string {
  if (hit.publishedAt) {
    const parsed = new Date(hit.publishedAt);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(hit.publishedAt)) return hit.publishedAt;
  }

  const haystack = options.bodyText ?? hit.bodyText ?? hit.snippet;
  const fromText = extractIsoDateFromNorwegianDocumentText(haystack);
  if (fromText) return fromText;

  const refMatch = hit.url.match(STORTINGET_REF_DATE);
  if (refMatch) {
    const sessionStart = Number(refMatch[1]);
    const month = refMatch[2]!;
    const day = refMatch[3]!;
    const monthNum = Number(month);
    const year = monthNum >= 9 && Number.isFinite(sessionStart) ? sessionStart : sessionStart + 1;
    const fromRef = isoFromParts(String(year), month, day);
    if (fromRef) return fromRef;
  }

  return SAKSSOK_UNKNOWN_DATE_LABEL;
}

export function isKnownIsoDate(date: string): boolean {
  return date !== SAKSSOK_UNKNOWN_DATE_LABEL && /^\d{4}-\d{2}-\d{2}$/.test(date);
}