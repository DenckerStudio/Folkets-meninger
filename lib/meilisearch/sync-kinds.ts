import {
  MEILI_CROSS_SEARCH_KINDS,
  type MeiliCrossSearchKind,
} from '@/lib/meilisearch/types';

export function parseMeilisearchSyncKinds(
  raw: unknown,
): { ok: true; kinds: MeiliCrossSearchKind[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, kinds: [...MEILI_CROSS_SEARCH_KINDS] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'kinds må være en liste' };
  }
  const kinds: MeiliCrossSearchKind[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') {
      return { ok: false, error: 'kinds må være strenger' };
    }
    const kind = entry.trim();
    if (!(MEILI_CROSS_SEARCH_KINDS as readonly string[]).includes(kind)) {
      return { ok: false, error: `Ukjent kind: ${kind}` };
    }
    if (!kinds.includes(kind as MeiliCrossSearchKind)) {
      kinds.push(kind as MeiliCrossSearchKind);
    }
  }
  if (kinds.length === 0) {
    return { ok: false, error: 'kinds kan ikke være tom' };
  }
  return { ok: true, kinds };
}