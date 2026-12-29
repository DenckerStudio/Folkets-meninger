/**
 * Local retrieval check against a folkets_fagmedier JSON snapshot (not committed).
 * Usage: npx tsx scripts/verify-sakssok-retrieval.ts /path/to/fagmedier-sample.json
 */
import { readFile } from 'node:fs/promises';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';
import { rankFagmedierForQuery } from '@/lib/admin/research/sakssok/search-sources';
import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { deriveLegalSearchQuery } from '@/lib/admin/research/sakssok/legal-search-terms';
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
  const report: Record<string, unknown> = { articleCount: articles.length, queries: {} };

  for (const query of QUERIES) {
    const extra = deterministicQueryExpansion(query);
    const hits = rankFagmedierForQuery(articles, query, extra).slice(0, 8);
    const newsContext: SakssokSourceHit[] = hits.map((h) => ({
      id: h.url,
      title: h.tittel,
      url: h.url,
      domain: '',
      snippet: h.tittel,
      publishedAt: null,
      sourceType: 'media',
      outlet: h.kilde,
    }));
    const legalQuery = deriveLegalSearchQuery(query, newsContext);
    (report.queries as Record<string, unknown>)[query] = {
      legalSearchQuery: legalQuery,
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