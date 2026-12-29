/**
 * Verifiser lovsøk mot lokal Meilisearch indeks (full Lovdata-synk).
 * Kjør: npx tsx scripts/verify-sakssok-meilisearch-law.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  deriveLegalSearchQueries,
  rankLovdataByRelevance,
} from '@/lib/admin/research/sakssok/legal-search-terms';
import { searchLovdataParagraphsMulti } from '@/lib/lovdata/meilisearch-index';

const TUNED = [
  'Tesla FSD godkjenning i Norge',
  'aldersgrense sosiale medier',
  'datasentre strøm',
];

const UNTUNED = [
  'fiskeri kvoter nord-Norge',
  'barnehage bemanning norm',
];

const SNAPSHOT =
  process.env.SAKSSOK_FAGMEDIER_SNAPSHOT ??
  '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/fagmedier-sample_36ed.json';

type FagRow = { tittel: string; ingress: string; omrade: string; url: string };

function loadNewsContext(problem: string): import('@/lib/admin/research/sakssok/source-hit').SakssokSourceHit[] {
  if (!fs.existsSync(SNAPSHOT)) return [];
  const rows = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')) as FagRow[];
  const needle = problem.toLowerCase();
  const tokens = needle.split(/\s+/).filter((t) => t.length >= 4);
  return rows
    .filter((r) => {
      const hay = `${r.tittel} ${r.ingress} ${r.omrade}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    })
    .slice(0, 12)
    .map((r) => ({
      id: `fag:${r.url}`,
      title: r.tittel,
      url: r.url,
      domain: 'fagmedier',
      snippet: r.ingress,
      publishedAt: null,
      sourceType: 'media' as const,
    }));
}

async function runSubject(problem: string) {
  const news = loadNewsContext(problem);
  const queries = deriveLegalSearchQueries(problem, news);
  const raw = await searchLovdataParagraphsMulti(queries, 12);
  const ranked = rankLovdataByRelevance(raw, problem, news);
  return {
    queries,
    top: ranked.slice(0, 8).map((r) => ({
      id: r.id,
      document_id: r.document_id,
      title: r.title.slice(0, 80),
      paragraph: r.paragraph.slice(0, 40),
    })),
  };
}

async function main() {
  const report: Record<string, unknown> = { at: new Date().toISOString() };

  for (const subject of [...TUNED, ...UNTUNED]) {
    report[subject] = await runSubject(subject);
  }

  const outPath = path.join(process.cwd(), 'tmp', 'sakssok-meilisearch-law.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(`Wrote ${outPath}`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});