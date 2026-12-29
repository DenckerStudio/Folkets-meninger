/**
 * Fagmedier + Lovdata (lokal Meilisearch) for standard saksemner.
 * npx tsx scripts/verify-sakssok-full-subjects.ts /path/to/fagmedier.json
 */
import { readFile } from 'node:fs/promises';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import { deriveLegalSearchQueries, rankLovdataByRelevance } from '@/lib/admin/research/sakssok/legal-search-terms';
import { rankFagmedierForQuery, fagmedierRowsToHits } from '@/lib/admin/research/sakssok/fagmedier-hits';
import {
  deterministicQueryExpansion,
  proposeLegalSearchHintsWithLocalAi,
} from '@/lib/admin/research/sakssok/local-ai';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { searchLovdataParagraphsMulti } from '@/lib/lovdata/meilisearch-index';

const SUBJECTS = [
  'Tesla FSD godkjenning i Norge',
  'aldersgrense sosiale medier',
  'datasentre strøm',
  'kontantstøtte',
  'ulvejakt lisensfelling',
  'vindkraft konsesjon',
  'bompenger',
  'sykelønn',
  'lakselus',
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

async function runSubject(
  query: string,
  articles: FagmedierArticleRow[],
  corpusHays: string[],
  corpusVocabulary: Set<string>,
) {
  const extra = deterministicQueryExpansion(query, corpusVocabulary);
  const profile = createRelevanceProfile({
    corpusHays,
    query,
    extraTerms: extra,
    corpusVocabulary,
  });
  const fagTop = rankFagmedierForQuery(articles, profile).slice(0, 5);
  const news = fagmedierRowsToHits({ articles, query, extraTerms: extra, profile, limit: 12 });
  const aiHints = await proposeLegalSearchHintsWithLocalAi(query);
  const hints = aiHints ?? { norwegianTerms: [], lawTitles: [], englishTerms: [] };
  const legalQueries = deriveLegalSearchQueries({
    searchQuery: query,
    newsHits: news,
    hints,
    relevanceProfile: profile,
    corpusVocabulary,
  });
  const lovRaw = await searchLovdataParagraphsMulti(legalQueries, 12);
  const lawTop = rankLovdataByRelevance(
    lovRaw,
    query,
    news,
    hints,
    profile,
    corpusVocabulary,
  ).slice(0, 5);

  return {
    fagmedierTop5: fagTop.map((r) => ({ kilde: r.kilde, tittel: r.tittel.slice(0, 100) })),
    lawTop5: lawTop.map((r) => ({
      document_id: r.document_id,
      title: r.title.slice(0, 90),
      paragraph: r.paragraph,
    })),
    legalQueries,
  };
}

async function main() {
  const snapshotPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/fagmedier-sample_36ed.json';
  const articles = await loadArticles(snapshotPath);
  const corpusHays = articles.map((r) => `${r.tittel} ${r.ingress} ${r.omrade}`);
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);

  const report: Record<string, unknown> = { at: new Date().toISOString() };
  for (const subject of SUBJECTS) {
    report[subject] = await runSubject(subject, articles, corpusHays, corpusVocabulary);
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});