/**
 * Filtrering + dossier-bygg for representative problemstillinger (offline, ingen prod).
 * npx tsx scripts/verify-sakssok-dossier-samples.ts [fagmedier.json]
 */
import { readFile } from 'node:fs/promises';
import { buildDossierFromHits } from '@/lib/admin/research/sakssok/dossier-builder';
import { filterHitsForDossier } from '@/lib/admin/research/sakssok/hit-relevance';
import { fagmedierRowsToHits } from '@/lib/admin/research/sakssok/fagmedier-hits';
import { deterministicQueryExpansion } from '@/lib/admin/research/sakssok/local-ai';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { FagmedierArticleRow } from '@/lib/admin/research/fagmedier/service';

const SUBJECTS = [
  'Selvkjørende biler i EU',
  'Tesla FSD godkjenning i Norge',
  'forbud mot fossilreklame',
  'pensjonsalder',
];

function mapRow(raw: Record<string, unknown>): FagmedierArticleRow | null {
  const tittel = String(raw.tittel ?? raw.title ?? '').trim();
  const url = String(raw.url ?? '').trim();
  if (!tittel || !url) return null;
  return {
    tittel,
    url,
    ingress: String(raw.ingress ?? '').trim(),
    kilde: String(raw.kilde ?? '').trim(),
    omrade: String(raw.omrade ?? '').trim(),
    publisert: String(raw.publisert ?? '').trim() || null,
    kildetype: (String(raw.kildetype ?? 'fagmedium').trim() ||
      'fagmedium') as FagmedierArticleRow['kildetype'],
  };
}

async function main() {
  const path = process.argv[2] ?? '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/fagmedier-sample_8cdb.json';
  const json = JSON.parse(await readFile(path, 'utf8')) as unknown;
  const rowsRaw = Array.isArray(json) ? json : (json as { rows?: unknown[] }).rows ?? [];
  const articles = rowsRaw
    .map((r) => (r && typeof r === 'object' ? mapRow(r as Record<string, unknown>) : null))
    .filter((r): r is FagmedierArticleRow => Boolean(r));
  const corpusHays = articles.map((r) => `${r.tittel} ${r.ingress} ${r.omrade}`);
  const corpusVocabulary = buildCorpusVocabulary(corpusHays);

  const report: Record<string, unknown> = {};
  for (const problem of SUBJECTS) {
    const extra = deterministicQueryExpansion(problem, corpusVocabulary);
    const profile = createRelevanceProfile({
      corpusHays,
      query: problem,
      extraTerms: extra,
      corpusVocabulary,
    });
    const hits = fagmedierRowsToHits({
      articles,
      query: problem,
      extraTerms: extra,
      profile,
      limit: 20,
    });
    const relevant = filterHitsForDossier(hits, profile);
    const dossier = await buildDossierFromHits({
      problemStatement: problem,
      hits: relevant,
      relevanceProfile: profile,
    });
    report[problem] = {
      hits_in: hits.length,
      hits_relevant: relevant.length,
      regulation: dossier.regulation?.reference ?? null,
      timeline_labels: dossier.timeline.map((t) => t.label).slice(0, 6),
      positions: dossier.positions.length,
      arguments_for: dossier.arguments_for.map((a) => a.text.slice(0, 120)),
      arguments_against: dossier.arguments_against.map((a) => a.text.slice(0, 120)),
      gaps: dossier.gaps,
    };
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});