/**
 * Parse both Lovdata archives end-to-end (download if needed) and report stats.
 */
import { parseAllLovdataArchivesForStats } from '@/lib/lovdata/sync-archives';
import { rankLovdataByRelevance } from '@/lib/admin/research/sakssok/legal-search-terms';
import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';

async function main() {
  const started = Date.now();
  const stats = await parseAllLovdataArchivesForStats();
  const elapsedSec = Math.round((Date.now() - started) / 1000);

  const problem = 'Tesla FSD godkjenning i Norge';
  const corpusHays = stats.bilforskriftParagraphs.map((r) => `${r.title} ${r.excerpt}`);
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);
  const extra = deterministicQueryExpansion(problem, corpusVocabulary);
  const hints = { norwegianTerms: extra, lawTitles: [], englishTerms: [] };
  const profile = createRelevanceProfile({
    corpusHays,
    query: problem,
    extraTerms: extra,
    corpusVocabulary,
  });
  const rankedLaw = rankLovdataByRelevance(
    stats.bilforskriftParagraphs,
    problem,
    [],
    hints,
    profile,
    corpusVocabulary,
  ).slice(0, 5);

  console.log(
    JSON.stringify(
      {
        elapsedSec,
        peakHeapMb: stats.peakHeapMb,
        archives: stats.archives,
        bilforskriftParagraphCount: stats.bilforskriftParagraphs.length,
        bilforskriftTopForTesla: rankedLaw.map((row) => ({
          title: row.title,
          paragraph: row.paragraph,
          dokid: row.dokid,
          url: row.lovdata_url,
        })),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});