export type MatchedSearchEntityRow = {
  matchedKind: string;
  matchedEntityHint: string;
  count: number;
};

const SOME_MOTOR_SEARCH_MATCH_KINDS = new Set(['sak', 'politiker_media']);

export function aggregateMatchedSearchEntityRows(
  rows: Array<{ matched_kind?: unknown; matched_entity_hint?: unknown }>,
  minCount: number,
): MatchedSearchEntityRow[] {
  const counts = new Map<string, MatchedSearchEntityRow>();
  for (const row of rows) {
    const matchedKind = typeof row.matched_kind === 'string' ? row.matched_kind.trim() : '';
    const hint =
      typeof row.matched_entity_hint === 'string' ? row.matched_entity_hint.trim() : '';
    if (!matchedKind || !hint || !SOME_MOTOR_SEARCH_MATCH_KINDS.has(matchedKind)) continue;
    const key = `${matchedKind}:${hint}`;
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { matchedKind, matchedEntityHint: hint, count: 1 });
    }
  }
  return [...counts.values()]
    .filter((row) => row.count >= minCount)
    .sort((a, b) => b.count - a.count || a.matchedKind.localeCompare(b.matchedKind, 'nb'));
}