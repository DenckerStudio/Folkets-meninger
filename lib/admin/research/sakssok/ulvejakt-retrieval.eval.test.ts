/**
 * Fixture-eval: ekte sak→publikasjon-kode mot innspilte Storting-API-svar og innstillingstekst.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAiRelevanceCandidateHits } from '@/lib/admin/research/sakssok/hit-relevance';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import {
  applyArgumentVerificationItems,
  buildExtractedArgumentsFromLlmRows,
} from '@/lib/admin/research/sakssok/local-ai';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  extractDistinctiveTermWindows,
  postProcessStortingetEnrichedHits,
  SAKSSOK_LLM_BODY_MAX_CHARS,
} from '@/lib/admin/research/sakssok/stortinget-body-text';
import {
  recentStortingetSessionIds,
  searchStortingetPublicationsViaSaker,
  type StortingetSakRetrievalDeps,
} from '@/lib/admin/research/sakssok/stortinget-sak-publication-retrieval';
import type { StortingetSak, StortingetSakDetail } from '@/lib/stortinget';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE_DIR = join(__dirname, 'fixtures/ulvejakt-recorded');
const expansionFixture = JSON.parse(
  readFileSync(join(FIXTURE_DIR, 'ai-expansion.json'), 'utf8'),
) as { problem_statement: string; extra_terms: string[] };
const PROBLEM = expansionFixture.problem_statement;
const EXTRA_TERMS = expansionFixture.extra_terms;

const vocabulary = buildCorpusVocabulary([
  'Ulvejakt lisensfelling og skadefelling av rovvilt i norsk utmark',
  ...EXTRA_TERMS,
]);
const profile = createRelevanceProfile({
  corpusHays: ['Ulvejakt rovvilt lisensfelling naturmangfold'],
  query: PROBLEM,
  extraTerms: EXTRA_TERMS,
  corpusVocabulary: vocabulary,
});

const sakerBySession = new Map<string, StortingetSak[]>();
for (const session of ['2024-2025', '2025-2026']) {
  const path = join(FIXTURE_DIR, `saker-${session}.json`);
  const data = JSON.parse(readFileSync(path, 'utf8')) as { saker_liste?: StortingetSak[] };
  sakerBySession.set(session, data.saker_liste ?? []);
}

const sakDetails = new Map<string, StortingetSakDetail>();
for (const name of readdirSync(FIXTURE_DIR)) {
  const match = /^sak-(\d+)-detail\.json$/.exec(name);
  if (!match) continue;
  sakDetails.set(match[1]!, JSON.parse(readFileSync(join(FIXTURE_DIR, name), 'utf8')) as StortingetSakDetail);
}

const deps: StortingetSakRetrievalDeps = {
  fetchSakerListe: async (sessionId) => sakerBySession.get(sessionId) ?? [],
  fetchSakDetail: async (id) => sakDetails.get(id) ?? null,
};

async function runRetrievalEval() {
  const sessions = recentStortingetSessionIds(3).filter((s) => sakerBySession.has(s));
  assert.ok(sessions.length >= 2, 'for få innspilte sesjoner');

  const hits = await searchStortingetPublicationsViaSaker({
    problemStatement: PROBLEM,
    extraTerms: EXTRA_TERMS,
    corpusVocabulary: vocabulary,
    profile,
    maxSaker: 18,
    maxHits: 16,
    deps,
  });

  const urls = hits.map((h) => h.url.toLowerCase());
  const has115 = urls.some((u) => /202425-115s/.test(u));
  const has343 = urls.some((u) => /343l/.test(u));
  assert.ok(has115, `sak-rute skal gi Innst. 115 S, fikk: ${urls.join(', ')}`);
  assert.ok(has343 || has115, `forventet 343 L eller 115 S, fikk: ${urls.join(', ')}`);

  const full115 = readFileSync(join(FIXTURE_DIR, 'innst-115s-plain.txt'), 'utf8');
  const full343 = readFileSync(join(FIXTURE_DIR, 'innst-343l-plain.txt'), 'utf8');

  const hit115: SakssokSourceHit = {
    id: 'eval:115s',
    title: 'Innst. 115 S (2024-2025)',
    url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Innstillinger/Stortinget/2024-2025/inns-202425-115s/',
    domain: 'stortinget.no',
    snippet: 'Naturmangfold',
    publishedAt: null,
    sourceType: 'stortinget',
    bodyTextFull: full115,
  };

  const enriched115 = postProcessStortingetEnrichedHits([hit115], profile);
  const window115 = enriched115[0]?.bodyText ?? '';
  assert.ok(window115.length <= SAKSSOK_LLM_BODY_MAX_CHARS + 400);
  assert.ok(window115.includes('ulv') || /ulvejakt/i.test(window115));

  const { candidates } = buildAiRelevanceCandidateHits([enriched115[0]!, hit115], profile);
  assert.ok(candidates.some((h) => h.url.includes('115s')), '115 S skal være AI-kandidat');

  const window343 = extractDistinctiveTermWindows(full343, profile, SAKSSOK_LLM_BODY_MAX_CHARS);
  assert.ok(window343.length >= 200, '343 L skal gi vindu fra innspilt tekst');

  const proposition = 'Bør det tillates mer ulvejakt og lisensfelling av ulv?';
  const llmRows = [
    {
      quote:
        'at det ikke drives ulvejakt i ulvesonen, med unntak av skadefelling i ekstraordinære tilfeller.',
      stance: 'against',
    },
    {
      quote: 'og at bestanden for bjørn, gaupe, jerv og ulv bør økes.',
      stance: 'against',
    },
    {
      quote: 'åpnet for å skyte dyr som ikke har gjort skade.',
      stance: 'for',
    },
    {
      quote:
        'det mulig å felle fredede rovdyr selv når de ikke har gjort skade.',
      stance: 'for',
    },
    {
      quote: 'ulvebestanden er så liten at den er sterkt innavlet.',
      stance: 'against',
    },
  ];
  const parsed = buildExtractedArgumentsFromLlmRows(llmRows, full115, {
    title: hit115.title,
  });
  assert.ok(parsed.filter((a) => a.stance === 'for').length >= 2, 'minst 2 for-utkast fra innspilt tekst');
  assert.ok(parsed.filter((a) => a.stance === 'against').length >= 2, 'minst 2 mot-utkast fra innspilt tekst');

  const verified = applyArgumentVerificationItems(
    parsed,
    parsed.map((arg, i) => ({
      n: i + 1,
      stance: arg.stance,
    })),
    full115,
  );
  assert.ok(verified.length >= 4, `forventet verifiserte utkast, fikk ${verified.length}`);
  void proposition;
  assert.ok(verified.filter((a) => a.stance === 'for').length >= 2);
  assert.ok(verified.filter((a) => a.stance === 'against').length >= 2);
}

runRetrievalEval()
  .then(() => {
    console.log('ulvejakt-retrieval.eval.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });