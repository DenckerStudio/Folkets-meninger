import { writeFile } from 'node:fs/promises';
import { searchEurLexByFullText } from '@/lib/eurlex/cellar-search';
import { filterHitsForDossier } from '@/lib/admin/research/sakssok/hit-relevance';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

async function main() {
  const query = 'automated driving type approval';
  const res = await searchEurLexByFullText(query, { limit: 8 });
  const englishTerms = ['automated driving', 'type approval'];
  const profile = createRelevanceProfile({
    corpusHays: [],
    query: 'Selvkjørende biler i EU',
  });
  const hits: SakssokSourceHit[] = res.hits.map((row, i) => ({
    id: `eur:${i}`,
    title: row.title,
    url: row.url,
    domain: 'eur-lex.europa.eu',
    snippet: row.snippet,
    publishedAt: row.date,
    sourceType: 'eurlex',
  }));
  const kept = filterHitsForDossier(hits, profile, { englishTerms });
  const report = {
    query,
    error: res.error ?? null,
    found: res.hits.length,
    sample_titles: res.hits.slice(0, 5).map((h) => h.title),
    kept_after_relevance_filter: kept.length,
    kept_titles: kept.map((h) => h.title),
  };
  await writeFile(
    '/opt/cursor/artifacts/sakssok-eurlex-public.json',
    `${JSON.stringify(report, null, 2)}\n`,
    'utf8',
  );
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});