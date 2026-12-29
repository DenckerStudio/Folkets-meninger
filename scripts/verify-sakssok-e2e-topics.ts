/**
 * Kjør full sakssøk-pipeline (delsøk + fulltekst + dossier) for representative temaer.
 * Krever MEILISEARCH_HOST, evt. SEARXNG_BASE_URL, OLLAMA_BASE_URL for AI-trinn.
 *
 * npx tsx scripts/verify-sakssok-e2e-topics.ts
 */
import { writeFile } from 'node:fs/promises';
import { buildDefaultSubSearches } from '@/lib/admin/research/sakssok/sub-searches';
import { buildDossierFromHits } from '@/lib/admin/research/sakssok/dossier-builder';
import {
  createSakssokJobSearchContext,
  enrichHitsWithPageText,
  runSubSearch,
} from '@/lib/admin/research/sakssok/search-sources';
import { dedupeHitsByNormalizedTitle } from '@/lib/admin/research/fagmedier/title-dedupe';
import { englishQueriesForDossierFilter } from '@/lib/admin/research/sakssok/english-filter-terms';
import { buildAiRelevanceCandidateHits } from '@/lib/admin/research/sakssok/hit-relevance';
import { filterHitsByLocalAiRelevance } from '@/lib/admin/research/sakssok/local-ai';
import { isAnswerLlmConfigured } from '@/lib/blog/answer-llm';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const TOPICS = [
  'Selvkjørende biler i EU',
  'Tesla FSD godkjenning i Norge',
  'forbud mot fossilreklame',
  'pensjonsalder',
  'kontantstøtte',
  'bompenger',
];

function dedupeHits(hits: SakssokSourceHit[]): SakssokSourceHit[] {
  const seen = new Set<string>();
  const out: SakssokSourceHit[] = [];
  for (const hit of hits) {
    const key = hit.url.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}

async function runTopic(problem: string) {
  const started = Date.now();
  const ctx = await createSakssokJobSearchContext(problem);
  const subs = buildDefaultSubSearches(problem).filter((s) => s.enabled);
  const all: SakssokSourceHit[] = [];
  for (const sub of subs) {
    const result = await runSubSearch(sub, ctx);
    const maxFetches = sub.id === 'argumenter' ? 10 : 6;
    const enriched = await enrichHitsWithPageText(result.hits, {
      maxFetches,
      problemProfile: ctx.problemProfile,
    });
    all.push(...enriched);
  }
  const mergedAll = dedupeHitsByNormalizedTitle(dedupeHits(all));
  const englishForFilter = englishQueriesForDossierFilter(
    ctx.legalHints.englishTerms,
    ctx.eurLexEnglishQueries,
  );
  const { deterministic, candidates } = buildAiRelevanceCandidateHits(
    mergedAll,
    ctx.problemProfile,
    { englishQueries: englishForFilter },
  );
  const strictDeterministicIds = new Set(deterministic.map((h) => h.id));
  let merged = deterministic;
  let hitsPreFilteredForDossier = false;
  const aiRelevant = await filterHitsByLocalAiRelevance({
    problemStatement: problem,
    hits: candidates.map((h) => ({
      id: h.id,
      title: h.title,
      excerpt: (h.bodyText ?? h.snippet).slice(0, 400),
    })),
    strictDeterministicIds,
  });
  if (aiRelevant.kind === 'ok') {
    merged = candidates.filter((h) => aiRelevant.relevantIds.has(h.id));
    hitsPreFilteredForDossier = true;
  }
  const dossier = await buildDossierFromHits({
    problemStatement: problem,
    hits: merged,
    relevanceProfile: ctx.problemProfile,
    englishQueries: englishForFilter,
    hitsPreFilteredForDossier,
  });
  return {
    duration_ms: Date.now() - started,
    hits_merged: merged.length,
    eurlex: merged.filter((h) => h.sourceType === 'eurlex').length,
    regulation: dossier.regulation?.reference ?? null,
    arguments_for: dossier.arguments_for.length,
    arguments_against: dossier.arguments_against.length,
    timeline_sample: dossier.timeline.slice(0, 4).map((t) => t.label),
    status_summary: dossier.status_summary.slice(0, 200),
    gaps: dossier.gaps,
    english_terms: ctx.legalHints.englishTerms,
  };
}

async function main() {
  const meta = {
    ollama: isAnswerLlmConfigured(),
    meili: Boolean(process.env.MEILISEARCH_HOST),
    searxng: Boolean(process.env.SEARXNG_BASE_URL || process.env.SAKSSOK_SEARXNG_URL),
    crawl4ai: Boolean(process.env.CRAWL4AI_INTERNAL_URL),
  };
  console.error('verify-sakssok-e2e-topics env', meta);

  const report: Record<string, unknown> = { meta, topics: {} as Record<string, unknown> };
  for (const topic of TOPICS) {
    console.error(`running: ${topic}`);
    report.topics = report.topics ?? {};
    (report.topics as Record<string, unknown>)[topic] = await runTopic(topic);
  }

  const outPath = '/opt/cursor/artifacts/sakssok-e2e-topics.json';
  await writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});