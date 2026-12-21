import { linkSporsmalToIssues } from '@/lib/stortinget-sporsmal/crosslink/link';
import type {
  IssueCrosslinkContext,
  OrdVsHandlingRow,
  SporsmalCrosslinkRow,
} from '@/lib/stortinget-sporsmal/crosslink/types';
import type { PolitikerStemmerRow } from '@/lib/politiker-profile-stemmer-model';

function temaLabelForRow(sporsmal: SporsmalCrosslinkRow): string {
  const emne = sporsmal.emner[0]?.trim();
  if (emne) return emne;
  return sporsmal.title.trim() || `Spørsmål ${sporsmal.id}`;
}

/** Slår sammen spørsmål og stortingsstemmer per sak/tema for én politiker. */
export function buildOrdVsHandlingRows(input: {
  sporsmalRows: SporsmalCrosslinkRow[];
  issueContexts: IssueCrosslinkContext[];
  issueTitleById: ReadonlyMap<string, string>;
  stemmerRows: PolitikerStemmerRow[];
  politicianId: string;
  limit?: number;
}): OrdVsHandlingRow[] {
  const voteByIssue = new Map(
    input.stemmerRows.map((row) => [row.issueId, row] as const),
  );

  const links = linkSporsmalToIssues(input.sporsmalRows, input.issueContexts, {
    politicianIds: [input.politicianId],
  });

  const sporsmalById = new Map(input.sporsmalRows.map((row) => [row.id, row]));
  const out: OrdVsHandlingRow[] = [];
  const seen = new Set<string>();

  for (const link of links) {
    const vote = voteByIssue.get(link.issueId);
    if (!vote) continue;
    const sporsmal = sporsmalById.get(link.sporsmalId);
    if (!sporsmal) continue;
    const dedupeKey = `${link.sporsmalId}:${link.issueId}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    out.push({
      temaLabel: temaLabelForRow(sporsmal),
      sporsmalId: sporsmal.id,
      sporsmalTitle: sporsmal.title,
      issueId: link.issueId,
      issueTitle: input.issueTitleById.get(link.issueId) ?? vote.sakTitle,
      representantVote: vote.representantVote,
      voteringTema: vote.voteringTema,
    });
  }

  const cap = input.limit ?? 12;
  return out.slice(0, cap);
}