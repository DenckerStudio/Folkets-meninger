import type { ArgumentMapSourceLink } from '@/lib/admin/research/argument-maps/types';
import type { ArgumentSourceType } from '@/lib/research/argument-maps/innlegg-count';
import { resolveArgumentSourceHref } from '@/lib/research/argument-maps/source-href';

const FM_SAK_PATH_RE = /\/sak\/(\d+)(?:\?|$|\/)/;
const STORTINGET_QUERY_P_RE = /[?&]p=(\d+)\b/i;
const STORTINGET_SAK_PAGE_RE = /\/Saker-og-publikasjoner\/Saker\/Sak\//i;
const STORED_SAK_TITLE_RE = /^sak\s*[#:.-]?\s*(\d+)$/i;

function exactNumericId(value: string): string | null {
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed : null;
}

function stortingetCaseIdFromUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || !/stortinget\.no/i.test(trimmed)) return null;
  if (!STORTINGET_SAK_PAGE_RE.test(trimmed)) return null;
  return trimmed.match(STORTINGET_QUERY_P_RE)?.[1] ?? null;
}

function exactIdsFromUrl(url: string, sourceType: ArgumentSourceType): string[] {
  const trimmed = url.trim();
  if (!trimmed) return [];
  const ids = new Set<string>();

  const fmPath = trimmed.match(FM_SAK_PATH_RE);
  if (fmPath?.[1]) ids.add(fmPath[1]);

  const stortingetCase = stortingetCaseIdFromUrl(trimmed);
  if (stortingetCase) ids.add(stortingetCase);

  if (sourceType === 'merknad' || sourceType === 'innstilling') {
    const numeric = exactNumericId(trimmed);
    if (numeric) ids.add(numeric);
  }

  return [...ids];
}

/** Alle eksakte sak-id-er dokumentet lagrer for én kilde. */
export function exactSakIdsFromArgumentSource(source: ArgumentMapSourceLink): string[] {
  const type = source.sourceType as ArgumentSourceType;
  const raw = source.url.trim();
  const title = source.title.trim();
  const ids = new Set<string>();

  for (const id of exactIdsFromUrl(raw, type)) ids.add(id);
  if (raw) {
    const href = resolveArgumentSourceHref(type, raw);
    for (const id of exactIdsFromUrl(href, type)) ids.add(id);
  }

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