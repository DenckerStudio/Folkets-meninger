/**
 * Fagmedier + Lovdata (lokal Meilisearch) — samme sti som prod (`profileForSubSearch` + REVIEW5-hint der tilgjengelig).
 * npx tsx scripts/verify-sakssok-full-subjects.ts [/path/to/fagmedier.json]
 */
import { readFile } from 'node:fs/promises';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import { deriveLegalSearchQueries, rankLovdataByRelevance } from '@/lib/admin/research/sakssok/legal-search-terms';
import { rankFagmedierForQuery, fagmedierRowsToHits } from '@/lib/admin/research/sakssok/fagmedier-hits';
import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { REVIEW5_LEGAL_HINTS } from '@/lib/admin/research/sakssok/review5-legal-hints';
import {
  profileForSubSearch,
  type SakssokJobSearchContext,
} from '@/lib/admin/research/sakssok/search-context';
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

function buildJobContext(
  problem: string,
  articles: FagmedierArticleRow[],
  corpusHays: string[],
): SakssokJobSearchContext {
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);
  const extra = deterministicQueryExpansion(problem, corpusVocabulary);
  const problemProfile = createRelevanceProfile({
    corpusHays,
    query: problem,
    extraTerms: extra,
    corpusVocabulary,
  });
  return {
    problemStatement: problem,
    fagmedierArticles: articles,
    fagmedierError: null,
    fagmedierTruncated: false,
    corpusHays,
    corpusVocabulary,
    problemExtraTerms: extra,
    problemProfile,
    newsContext: [],
    legalHints:
      REVIEW5_LEGAL_HINTS[problem] ?? { norwegianTerms: [], lawTitles: [], englishTerms: [] },
  };
}

async function runSubject(query: string, jobCtx: SakssokJobSearchContext) {
  const profile = profileForSubSearch(jobCtx, query);
  const hints = jobCtx.legalHints;
  const fagTop = rankFagmedierForQuery(jobCtx.fagmedierArticles, profile).slice(0, 5);
  const news = fagmedierRowsToHits({
    articles: jobCtx.fagmedierArticles,
    query,
    extraTerms: jobCtx.problemExtraTerms,
    profile,
    limit: 12,
  });
  const legalQueries = deriveLegalSearchQueries({
    searchQuery: query,
    newsHits: news,
    hints,
    relevanceProfile: profile,
    corpusVocabulary: jobCtx.corpusVocabulary,
  });
  const lovRaw = await searchLovdataParagraphsMulti(legalQueries, 12);
  const lawTop = rankLovdataByRelevance(lovRaw, query, news, hints, profile).slice(0, 5);

  return {
    hintSource: REVIEW5_LEGAL_HINTS[query] ? 'review5' : 'empty',
    fagmedierTop5: fagTop.map((r) => ({ kilde: r.kilde, tittel: r.tittel.slice(0, 100) })),
    lawTop5: lawTop.map((r) => ({
      document_id: r.document_id,
      title: r.title.slice(0, 90),
      paragraph: r.paragraph,
    })),
    legalQueries,
    lawRawCount: lovRaw.length,
    lawFilteredCount: lawTop.length,
  };
}

async function main() {
  const snapshotPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/fagmedier-sample_36ed.json';
  const articles = await loadArticles(snapshotPath);
  const corpusHays = articles.map((r) => `${r.tittel} ${r.ingress} ${r.omrade}`);

  const report: Record<string, unknown> = { at: new Date().toISOString(), headNote: 'review5-law-scoring' };
  for (const subject of SUBJECTS) {
    const jobCtx = buildJobContext(subject, articles, corpusHays);
    report[subject] = await runSubject(subject, jobCtx);
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});