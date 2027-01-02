import {
  countDistinctiveTermHits,
  distinctiveSearchTerms,
  passesDistinctiveTermMatch,
} from '@/lib/admin/research/sakssok/distinctive-query-terms';
import { sporsmalSearchTerms } from '@/lib/admin/research/sakssok/stortinget-sporsmal-search';

export type SporsmalDbRow = {
  id: number;
  title: string;
  question_text: string;
  answer_text: string | null;
  datert_dato: string | null;
};

function haystackForSporsmalRow(row: SporsmalDbRow): string {
  return `${row.title}\n${row.question_text}\n${row.answer_text ?? ''}`;
}

export function rankSporsmalDatabaseRows(
  rows: SporsmalDbRow[],
  problemStatement: string,
  limit: number,
): SporsmalDbRow[] {
  const distinctive = distinctiveSearchTerms(
    sporsmalSearchTerms(problemStatement, ''),
  );
  if (distinctive.length === 0) return [];

  const scored = rows
    .map((row) => {
      const hay = haystackForSporsmalRow(row);
      const { matched, weightedScore } = countDistinctiveTermHits(hay, distinctive);
      return { row, matched, weightedScore };
    })
    .filter((entry) => passesDistinctiveTermMatch(haystackForSporsmalRow(entry.row), distinctive));

  scored.sort((a, b) => {
    if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
    if (b.matched !== a.matched) return b.matched - a.matched;
    const da = a.row.datert_dato ?? '';
    const db = b.row.datert_dato ?? '';
    return db.localeCompare(da);
  });

  return scored.slice(0, limit).map((entry) => entry.row);
}