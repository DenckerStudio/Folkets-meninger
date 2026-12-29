/**
 * Local retrieval check against a folkets_fagmedier JSON snapshot (not committed).
 * Usage: npx tsx scripts/verify-sakssok-retrieval.ts /path/to/fagmedier-sample.json
 */
import { readFile } from 'node:fs/promises';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import { rankFagmedierForQuery } from '@/lib/admin/research/sakssok/fagmedier-hits';
import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { deriveLegalSearchQueries } from '@/lib/admin/research/sakssok/legal-search-terms';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { fagmedierRowsToHits } from '@/lib/admin/research/sakssok/fagmedier-hits';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const QUERIES = [
  'Tesla FSD godkjenning i Norge',
  'aldersgrense sosiale medier',
  'datasentre strøm',
];

function mapSnapshotRow(raw: Record<string, unknown>): FagmedierArticleRow | null {
  const tittel = String(raw.tittel ?? raw.title ?? '').trim();
  const url = String(raw.url ?? '').trim();
  if (!tittel || !url) return null;
  return {
    tittel,
    url,
    ingress: String(raw.ingress ?? raw.lead ?? '').trim(),
    kilde: String(raw.kilde ?? raw.source ?? '').trim(),
    omrade: String(raw.omrade ?? raw.category ?? '').trim(),
    publisert: String(raw.publisert ?? raw.published_at ?? '').trim() || null,
    kildetype: String(raw.kildetype ?? 'fagmedium').trim() as FagmedierArticleRow['kildetype'],
  };
}

async function loadArticles(path: string): Promise<FagmedierArticleRow[]> {
  const json = JSON.parse(await readFile(path, 'utf8')) as unknown;
  const rows = Array.isArray(json) ? json : (json as { rows?: unknown[] }).rows ?? [];
  const out: FagmedierArticleRow[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== 'object') continue;
    const row = mapSnapshotRow(raw as Record<string, unknown>);
    if (row) out.push(row);
  }
  return out;
}

async function main() {
  const snapshotPath = process.argv[2];
  if (!snapshotPath) {
    console.error('Usage: npx tsx scripts/verify-sakssok-retrieval.ts <fagmedier-sample.json>');
    process.exit(1);
  }

  const articles = await loadArticles(snapshotPath);
  const corpusHays = articles.map((row) => `${row.tittel} ${row.ingress} ${row.omrade}`);
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);
  const report: Record<string, unknown> = { articleCount: articles.length, queries: {} };

  for (const query of QUERIES) {
    const extra = deterministicQueryExpansion(query, corpusVocabulary);
    const profile = createRelevanceProfile({
      corpusHays,
      query,
      extraTerms: extra,
      corpusVocabulary,
    });
    const hits = rankFagmedierForQuery(articles, profile).slice(0, 8);
    const newsContext: SakssokSourceHit[] = fagmedierRowsToHits({
      articles,
      query,
      extraTerms: extra,
      profile,
      limit: 12,
    });
    const legalQueries = deriveLegalSearchQueries({
      searchQuery: query,
      newsHits: newsContext,
      hints: { norwegianTerms: extra, lawTitles: [], englishTerms: [] },
      relevanceProfile: profile,
      corpusVocabulary,
    });
    (report.queries as Record<string, unknown>)[query] = {
      legalSearchQueries: legalQueries,
      topFagmedier: hits.map((h) => ({
        kilde: h.kilde,
        score: Number(h.score.toFixed(3)),
        tittel: h.tittel.slice(0, 120),
      })),
    };
  }

  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});