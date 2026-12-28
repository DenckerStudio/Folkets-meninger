import type { ArgumentMapSourceLink } from '@/lib/admin/research/argument-maps/types';
import type { ArgumentSourceType } from '@/lib/research/argument-maps/innlegg-count';
import { resolveArgumentSourceHref } from '@/lib/research/argument-maps/source-href';

const FM_SAK_PATH_RE = /\/sak\/(\d+)(?:\?|$|\/)/;
const STORTINGET_QUERY_P_RE = /[?&]p=(\d+)\b/i;
const STORED_SAK_TITLE_RE = /^sak\s*[#:.-]?\s*(\d+)$/i;

function exactNumericId(value: string): string | null {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed : null;
}

function exactIdsFromUrl(url: string): string[] {
  const trimmed = url.trim();
  if (!trimmed) return [];
  const ids = new Set<string>();

  const numeric = exactNumericId(trimmed);
  if (numeric) {
    ids.add(numeric);
    return [...ids];
  }

  const fmPath = trimmed.match(FM_SAK_PATH_RE);
  if (fmPath?.[1]) ids.add(fmPath[1]);

  if (/stortinget\.no/i.test(trimmed)) {
    const queryMatch = trimmed.match(STORTINGET_QUERY_P_RE);
    if (queryMatch?.[1]) ids.add(queryMatch[1]);
  }

  return [...ids];
}

/** Alle eksakte sak-id-er dokumentet lagrer for én kilde. */
export function exactSakIdsFromArgumentSource(source: ArgumentMapSourceLink): string[] {
  const type = source.sourceType as ArgumentSourceType;
  const raw = source.url.trim();
  const title = source.title.trim();
  const ids = new Set<string>();

  for (const id of exactIdsFromUrl(raw)) ids.add(id);
  if (raw) {
    for (const id of exactIdsFromUrl(resolveArgumentSourceHref(type, raw))) ids.add(id);
  }

  if ((type === 'merknad' || type === 'innstilling') && raw) {
    const numeric = exactNumericId(raw);
    if (numeric) ids.add(numeric);
  }

  const titleNumeric = exactNumericId(title);
  if (titleNumeric) ids.add(titleNumeric);
  const titleSak = title.match(STORED_SAK_TITLE_RE);
  if (titleSak?.[1]) ids.add(titleSak[1]);

  return [...ids];
}

export function argumentSourceMatchesIssueId(
  source: ArgumentMapSourceLink,
  issueId: string,
): boolean {
  const target = issueId.trim();
  if (!target) return false;
  return exactSakIdsFromArgumentSource(source).includes(target);
}