import type { ArgumentMapSourceLink } from '@/lib/admin/research/argument-maps/types';
import type { ArgumentSourceType } from '@/lib/research/argument-maps/innlegg-count';
import { resolveArgumentSourceHref } from '@/lib/research/argument-maps/source-href';

const SAK_PATH_RE = /\/sak\/(\d+)(?:\?|$|\/)/;

/** Ekstraher numerisk sak-id fra kilde — ingen delstreng-treff på tilfeldige URL-er. */
export function canonicalSakIdFromArgumentSource(source: ArgumentMapSourceLink): string | null {
  const raw = source.url.trim();
  const type = source.sourceType as ArgumentSourceType;
  if (/^\d+$/.test(raw) && (type === 'merknad' || type === 'innstilling')) {
    return raw;
  }
  const href = resolveArgumentSourceHref(type, raw);
  const match = href.match(SAK_PATH_RE);
  return match?.[1] ?? null;
}

export function argumentSourceMatchesIssueId(
  source: ArgumentMapSourceLink,
  issueId: string,
): boolean {
  const canonical = canonicalSakIdFromArgumentSource(source);
  return canonical !== null && canonical === issueId.trim();
}