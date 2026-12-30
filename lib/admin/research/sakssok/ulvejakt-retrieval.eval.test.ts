/**
 * Fixture-eval: ekte sak→publikasjon-kode mot innspilte Storting-API-svar og innstillingstekst.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import {
  extractDistinctiveTermWindows,
  llmBodyWindowCoversCommitteeStances,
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
const PROBLEM = 'ulvejakt lisensfelling';
/** Simulerer lokal AI query expansion (ikke hardkodet i hybrid-søk). */
const EXTRA_TERMS = ['rovvilt', 'skadefelling', 'viltressurs', 'storvilt'];

const vocabulary = buildCorpusVocabulary([
  'Ulvejakt lisensfelling og skadefelling av rovvilt i norsk utmark',
]);
const profile = createRelevanceProfile({
  corpusHays: ['Ulvejakt rovvilt lisensfelling'],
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
  const has343 = urls.some((u) => /343l/.test(u));
  const has115 = urls.some((u) => /202425-115s/.test(u));
  const has436 = urls.some((u) => /436l/.test(u));
  assert.ok(
    has343 || has115 || has436,
    `sak-rute skal gi minst én mål-innstilling (343/115/436), fikk: ${urls.join(', ')}`,
  );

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

  const processed115 = postProcessStortingetEnrichedHits([hit115], profile);
  const window115 = processed115[0]?.bodyText ?? '';
  assert.ok(window115.length <= SAKSSOK_LLM_BODY_MAX_CHARS + 400);
  assert.ok(window115.includes('ulv') || /ulvejakt/i.test(window115));
  assert.ok(
    llmBodyWindowCoversCommitteeStances(window115),
    '115 S-vindu skal dekke både flertall og motstand i komitemerknader',
  );

  const window343 = extractDistinctiveTermWindows(full343, profile, SAKSSOK_LLM_BODY_MAX_CHARS);
  assert.ok(window343.length >= 200, '343 L skal gi vindu fra innspilt tekst');

  const stubExtract = {
    forQuote: '',
    againstQuote: '',
  };
  const forMatch = window115.match(/flertallet[^.]{20,200}/i);
  const againstMatch = window115.match(/(?:uenig|disse medlemmer|fra mindretall)[^.]{20,200}/i);
  assert.ok(forMatch, 'for-grunnlag i vindu');
  assert.ok(againstMatch, 'mot-grunnlag i vindu');
  stubExtract.forQuote = forMatch[0]!.trim();
  stubExtract.againstQuote = againstMatch[0]!.trim();
  assert.ok(stubExtract.forQuote.length >= 25 && stubExtract.againstQuote.length >= 25);
}

runRetrievalEval()
  .then(() => {
    console.log('ulvejakt-retrieval.eval.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });