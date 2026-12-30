/**
 * Fixture-eval for ulvejakt: sak-needles, innstilling-URL-er og argumentekstraksjon (for/mot).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import {
  postProcessStortingetEnrichedHits,
  SAKSSOK_LLM_BODY_MAX_CHARS,
} from '@/lib/admin/research/sakssok/stortinget-body-text';
import {
  publicationSearchNeedles,
  scoreSakListingForNeedles,
} from '@/lib/admin/research/sakssok/stortinget-sak-publication-retrieval';
import { extractArgumentsFromSourceWithRetry } from '@/lib/admin/research/sakssok/local-ai';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import { buildCorpusVocabulary } from '@/lib/admin/research/sakssok/norwegian-query';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(
  readFileSync(join(__dirname, 'fixtures/ulvejakt-sak-publication-retrieval.json'), 'utf8'),
) as {
  problem_statement: string;
  saker: Array<{
    tittel: string;
    korttittel: string;
    emne_liste: Array<{ navn: string }>;
  }>;
  publications: Array<{ url: string; title: string }>;
};

const vocabulary = buildCorpusVocabulary([
  'Ulvejakt og lisensfelling av ulv og rovvilt i norsk utmark',
]);

const needles = publicationSearchNeedles(fixture.problem_statement, [], vocabulary);
assert.ok(needles.includes('ulvejakt'));
assert.ok(needles.some((n) => n === 'ulv' || n === 'ulve'));

let scoredSaker = 0;
for (const sak of fixture.saker) {
  if (scoreSakListingForNeedles(sak, needles) > 0) scoredSaker += 1;
}
assert.ok(scoredSaker >= 1, 'forventet minst én relevant sak i fixture');

const innstUrlPatterns = [/115s/i, /343l/i, /436l/i];
const matchedPublications = fixture.publications.filter((row) =>
  innstUrlPatterns.some((re) => re.test(row.url)),
);
assert.ok(matchedPublications.length >= 1, 'fixture må inneholde minst én mål-innstilling');

const profile = createRelevanceProfile({
  corpusHays: ['Ulvejakt lisensfelling rovvilt'],
  query: fixture.problem_statement,
  corpusVocabulary: vocabulary,
});

const padding = 'fyllestekst uten tema eller storting. '.repeat(9_000);
const debateCore =
  ' Flertallet mener lisensfelling og begrenset ulvejakt er nødvendig for tamrein og sau. ' +
  'Mindretallet vil styrke vernet av ulv og redusere kvoten for felte ulver i utmark. ';
const fullBody = padding + debateCore + padding;

const targetPub = matchedPublications[0]!;
const enrichedHit: SakssokSourceHit = {
  id: `fixture:${targetPub.url}`,
  title: targetPub.title,
  url: targetPub.url,
  domain: 'stortinget.no',
  snippet: 'Innstilling om ulv',
  publishedAt: null,
  sourceType: 'stortinget',
  bodyTextFull: fullBody,
  bodyText: fullBody.slice(0, 80_000),
};

const processed = postProcessStortingetEnrichedHits([enrichedHit], profile);
assert.equal(processed.length, 1);
const windowed = processed[0]!.bodyText ?? '';
assert.ok(windowed.length <= SAKSSOK_LLM_BODY_MAX_CHARS + 200);
assert.ok(windowed.includes('ulv'));
assert.ok(/lisensfelling|ulvejakt|Flertallet|Mindretallet/i.test(windowed));
assert.equal(processed[0]!.bodyTextFull, undefined);

function mockFetch(responses: string[]): typeof fetch {
  let call = 0;
  return async () => {
    const body = responses[call] ?? responses[responses.length - 1]!;
    call += 1;
    return {
      ok: true,
      async text() {
        return '';
      },
      async json() {
        return { response: body, done_reason: 'stop', eval_count: 10 };
      },
    } as Response;
  };
}

async function runArgumentEval() {
  process.env.ANSWER_LLM_URL = 'http://answer-llm-mock.test';
  process.env.ANSWER_LLM_MODEL = 'mock-model';

  const extractJson = JSON.stringify({
    arguments: [
      {
        quote: 'Flertallet mener lisensfelling og begrenset ulvejakt er nødvendig',
        stance: 'for',
      },
      {
        quote: 'Mindretallet vil styrke vernet av ulv og redusere kvoten',
        stance: 'against',
      },
    ],
  });
  const verifyJson = JSON.stringify({
    proposition: 'Bør ulvejakt med lisensfelling tillates?',
    specific_subject: 'Ulvejakt og lisensfelling',
    judgments: [
      { n: 1, addresses_proposition: true, stance: 'for' },
      { n: 2, addresses_proposition: true, stance: 'against' },
    ],
  });

  const result = await extractArgumentsFromSourceWithRetry(
    {
      problemStatement: fixture.problem_statement,
      argumentProposition: 'Bør ulvejakt med lisensfelling tillates?',
      title: targetPub.title,
      sourceText: windowed,
    },
    { fetchImpl: mockFetch([extractJson, verifyJson]) },
  );

  assert.equal(result.kind, 'ok');
  if (result.kind === 'ok') {
    const stances = new Set(result.arguments.map((a) => a.stance));
    assert.ok(stances.has('for'));
    assert.ok(stances.has('against'));
  }
}

runArgumentEval()
  .then(() => {
    console.log('ulvejakt-retrieval.eval.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });