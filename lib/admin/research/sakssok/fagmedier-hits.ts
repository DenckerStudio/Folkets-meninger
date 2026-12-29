import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import {
  passesAuthorityRelevance,
  passesRelevanceThreshold,
  textRelevanceScore,
  type SakssokRelevanceProfile,
} from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

function headlineDate(raw: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export function fagmedierRowsToHits(input: {
  articles: FagmedierArticleRow[];
  query: string;
  extraTerms: string[];
  profile: SakssokRelevanceProfile;
  limit?: number;
  filter?: (row: FagmedierArticleRow) => boolean;
  authorityMode?: boolean;
}): SakssokSourceHit[] {
  const scored: Array<{ hit: SakssokSourceHit; score: number }> = [];
  for (const row of input.articles) {
    if (input.filter && !input.filter(row)) continue;
    const hay = `${row.tittel} ${row.ingress} ${row.omrade}`;
    const passes = input.authorityMode
      ? passesAuthorityRelevance(hay, input.profile)
      : passesRelevanceThreshold(hay, input.profile);
    if (!passes) continue;
    const ingress = row.ingress || row.tittel;
    scored.push({
      score: textRelevanceScore(hay, input.profile),
      hit: {
        id: `fag:${row.url}`,
        title: row.tittel,
        url: row.url,
        domain: safeHostname(row.url),
        snippet: ingress,
        publishedAt: headlineDate(row.publisert),
        sourceType: row.kildetype,
        kildetype: row.kildetype,
        outlet: row.kilde,
        bodyText: `${row.tittel}. ${row.ingress}`.trim(),
      },
    });
  }
  scored.sort((a, b) => b.score - a.score);
  const cap = input.limit ?? 12;
  return scored.slice(0, cap).map((row) => row.hit);
}

function safeHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function rankFagmedierForQuery(
  articles: FagmedierArticleRow[],
  profile: SakssokRelevanceProfile,
): Array<{ tittel: string; kilde: string; url: string; score: number }> {
  const scored: Array<{ tittel: string; kilde: string; url: string; score: number }> = [];
  for (const row of articles) {
    const hay = `${row.tittel} ${row.ingress} ${row.omrade}`;
    if (!passesRelevanceThreshold(hay, profile)) continue;
    scored.push({
      tittel: row.tittel,
      kilde: row.kilde,
      url: row.url,
      score: textRelevanceScore(hay, profile),
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}