import assert from 'node:assert/strict';
import {
  applyStrictArgumentJudgments,
  buildStrictArgumentJudgmentPrompt,
  parseStrictArgumentJudgmentJson,
  STRICT_JUDGMENT_PROMPT_FORBIDDEN_TOKENS,
} from '@/lib/admin/research/sakssok/argument-strict-judgment';

const samplePrompt = buildStrictArgumentJudgmentPrompt({
  problemStatement: 'eksempel søk',
  argumentProposition: 'Skal tiltak X innføres?',
  title: 'Kilde A',
  candidates: [{ quote: 'Sitat om tiltaket.', stance: 'for' }],
});
const lowerPrompt = samplePrompt.toLowerCase();
for (const token of STRICT_JUDGMENT_PROMPT_FORBIDDEN_TOKENS) {
  assert.equal(
    lowerPrompt.includes(token),
    false,
    `prompt must not contain topic token: ${token}`,
  );
}

const parsed = parseStrictArgumentJudgmentJson(
  JSON.stringify({
    proposition: 'Bør Tesla FSD godkjennes i Norge?',
    specific_subject: 'Godkjenning av Tesla FSD i Norge',
    judgments: [
      { n: 1, argument_relevance: 'none', stance: 'none' },
      { n: 2, argument_relevance: 'direct', stance: 'against' },
      { n: 3, argument_relevance: 'indirect', stance: 'for' },
    ],
  }),
  3,
);
assert.ok(parsed);
const kept = applyStrictArgumentJudgments(
  [
    { quote: 'Generelle førerstøttesystemer kan være nyttige.', stance: 'for' },
    { quote: 'EU bør ikke godkjenne FSD uten klare krav.', stance: 'against' },
    { quote: 'Høy fart svekker kravene til førersikkerhet ved automatikk.', stance: 'against' },
  ],
  parsed!,
  'EU bør ikke godkjenne FSD uten klare krav.',
);
assert.equal(kept.length, 2);
assert.deepEqual(
  kept.map((k) => k.quote),
  [
    'EU bør ikke godkjenne FSD uten klare krav.',
    'Høy fart svekker kravene til førersikkerhet ved automatikk.',
  ],
);

console.log('argument-strict-judgment.test.ts: ok');