import {
  normalizeTverrsokQuery,
  TVERRSOK_MAX_QUERY_CHARS,
} from '@/lib/meilisearch/tverrsok';
import type { MeiliCrossSearchKind } from '@/lib/meilisearch/types';

const PII_PATTERNS: RegExp[] = [
  /\S+@\S+\.\S+/g,
  /\b\d{8,}\b/g,
];

export type SanitizedSearchQuery = {
  query: string;
  shouldLog: boolean;
};

export function sanitizeSearchQueryForLog(raw: string | null | undefined): SanitizedSearchQuery {
  const { query, shouldSearch } = normalizeTverrsokQuery(raw);
  if (!shouldSearch) {
    return { query: '', shouldLog: false };
  }
  let cleaned = query
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TVERRSOK_MAX_QUERY_CHARS);
  for (const pattern of PII_PATTERNS) {
    cleaned = cleaned.replace(pattern, '').replace(/\s+/g, ' ').trim();
  }
  return {
    query: cleaned.toLocaleLowerCase('nb-NO'),
    shouldLog: cleaned.length >= 2,
  };
}

export type SearchLogEntityHint = {
  matchedKind: MeiliCrossSearchKind | null;
  matchedEntityHint: string | null;
};

export function pickSearchLogEntityHint(
  hits: Array<{ kind: MeiliCrossSearchKind; id: string }>,
): SearchLogEntityHint {
  const first = hits[0];
  if (!first) {
    return { matchedKind: null, matchedEntityHint: null };
  }
  const entityId = first.id.includes(':') ? first.id.split(':').slice(1).join(':') : first.id;
  const hint =
    entityId.length > 0 && entityId.length <= 120 ? entityId.slice(0, 120) : null;
  return { matchedKind: first.kind, matchedEntityHint: hint };
}