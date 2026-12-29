/**
 * Fagmedier + Lovdata (lokal Meilisearch) — samme sti som prod (`searchLovdataForSubSearch` + REVIEW5/6-hint).
 * npx tsx scripts/verify-sakssok-full-subjects.ts [/path/to/fagmedier.json]
 */
import { readFile } from 'node:fs/promises';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import type { LegalSearchHints } from '@/lib/admin/research/sakssok/local-ai';
import {
  deriveLegalSearchQueries,
  findLovdataRankByTitleNeedle,
  rankLovdataByRelevance,
  searchLovdataForSubSearch,
} from '@/lib/admin/research/sakssok/legal-search-terms';
import { LOVDATA_MEILI_INDEX_UID } from '@/lib/lovdata/meilisearch-index';
import { meilisearchIndexStats } from '@/lib/meilisearch/client';
import { rankFagmedierForQuery, fagmedierRowsToHits } from '@/lib/admin/research/sakssok/fagmedier-hits';
import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { REVIEW5_LEGAL_HINTS } from '@/lib/admin/research/sakssok/review5-legal-hints';
import { REVIEW6_LEGAL_HINTS } from '@/lib/admin/research/sakssok/review6-legal-hints';
import {
  profileForSubSearch,
  type SakssokJobSearchContext,
} from '@/lib/admin/research/sakssok/search-context';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';

const DEFAULT_SUBJECTS = [
  'Tesla FSD godkjenning i Norge',
  'aldersgrense sosiale medier',
  'datasentre strøm',
  'kontantstøtte',
  'ulvejakt lisensfelling',
  'vindkraft konsesjon',
  'bompenger',
  'sykelønn',
  'lakselus',
  'grunnloven ytringsfrihet',
];

const SUBJECTS =
  process.argv[3]?.split('|').map((s) => s.trim()).filter(Boolean) ?? DEFAULT_SUBJECTS;

const EMPTY_HINTS: LegalSearchHints = { norwegianTerms: [], lawTitles: [], englishTerms: [] };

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
  legalHints: LegalSearchHints,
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
    legalHints,
    eurLexEnglishQueries: [],
  };
}

async function runSubject(query: string, jobCtx: SakssokJobSearchContext, hintLabel: string) {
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
  const lovRaw = await searchLovdataForSubSearch({
    searchQuery: query,
    newsHits: news,
    hints,
    relevanceProfile: profile,
    limitPerQuery: 12,
  });
  const lawTop = rankLovdataByRelevance(lovRaw, query, news, hints, profile, undefined, {
    maxPerDocument: 1,
  }).slice(0, 5);
  const selvkjørendeRank =
    query.includes('Tesla') || query.includes('FSD')
      ? findLovdataRankByTitleNeedle(
          lovRaw,
          query,
          news,
          hints,
          profile,
          'selvkjørende',
          { maxPerDocument: 1 },
        )
      : null;

  return {
    hintSource: hintLabel,
    fagmedierTop5: fagTop.map((r) => ({ kilde: r.kilde, tittel: r.tittel.slice(0, 100) })),
    lawTop5: lawTop.map((r) => ({
      document_id: r.document_id,
      title: r.title.slice(0, 90),
      paragraph: r.paragraph_display ?? r.paragraph,
      paragraph_heading: (r.paragraph_heading ?? '').slice(0, 120),
      chapter_heading: (r.chapter_heading ?? '').slice(0, 120),
    })),
    legalQueries,
    lawRawCount: lovRaw.length,
    lawFilteredCount: lawTop.length,
    selvkjørendeLawRank: selvkjørendeRank,
  };
}

async function main() {
  const snapshotPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/fagmedier-sample_36ed.json';
  const articles = await loadArticles(snapshotPath);
  const corpusHays = articles.map((r) => `${r.tittel} ${r.ingress} ${r.omrade}`);

  const indexStats = await meilisearchIndexStats(LOVDATA_MEILI_INDEX_UID);
  const lovdataIndexDocumentCount =
    indexStats.ok && indexStats.data?.numberOfDocuments != null
      ? indexStats.data.numberOfDocuments
      : null;
  const report: Record<string, unknown> = {
    at: new Date().toISOString(),
    headNote: 'review7-law-rank-swap',
    lovdataIndexDocumentCount,
  };
  for (const subject of SUBJECTS) {
    const review5Hints =
      REVIEW5_LEGAL_HINTS[subject] ?? { norwegianTerms: [], lawTitles: [], englishTerms: [] };
    const review6Hints =
      REVIEW6_LEGAL_HINTS[subject] ?? { norwegianTerms: [], lawTitles: [], englishTerms: [] };
    const base = { subject };
    const review5Ctx = buildJobContext(subject, articles, corpusHays, review5Hints);
    const review6Ctx = buildJobContext(subject, articles, corpusHays, review6Hints);
    const entry: Record<string, unknown> = {
      ...base,
      review5: await runSubject(subject, review5Ctx, REVIEW5_LEGAL_HINTS[subject] ? 'review5' : 'empty'),
      review6: await runSubject(subject, review6Ctx, REVIEW6_LEGAL_HINTS[subject] ? 'review6' : 'empty'),
    };
    if (subject.startsWith('Tesla')) {
      const noHintCtx = buildJobContext(subject, articles, corpusHays, EMPTY_HINTS);
      entry.teslaWithoutHints = await runSubject(subject, noHintCtx, 'empty');
    }
    report[subject] = entry;
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});