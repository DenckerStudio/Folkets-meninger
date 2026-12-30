import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyStrictArgumentJudgments,
  assertNoForbiddenJudgeTopicTokens,
  buildStrictArgumentJudgmentPrompt,
  classifyStrictArgumentJudgments,
  parseStrictArgumentJudgmentJson,
  STRICT_JUDGMENT_PROMPT_FORBIDDEN_TOKENS,
} from '@/lib/admin/research/sakssok/argument-strict-judgment';

const __dirname = dirname(fileURLToPath(import.meta.url));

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

const judgeSource = readFileSync(join(__dirname, 'argument-strict-judgment.ts'), 'utf8');
const listMarker = 'STRICT_JUDGMENT_PROMPT_FORBIDDEN_TOKENS';
const listStart = judgeSource.indexOf(listMarker);
assert.ok(listStart >= 0);
const beforeList = judgeSource.slice(0, listStart);
const afterList = judgeSource.slice(listStart);
const afterArrayEnd = afterList.indexOf('] as const;');
assert.ok(afterArrayEnd >= 0);
const codeToScan = beforeList + afterList.slice(afterArrayEnd + '] as const;'.length);
assertNoForbiddenJudgeTopicTokens(codeToScan, 'argument-strict-judgment.ts');

const parsed = parseStrictArgumentJudgmentJson(
  JSON.stringify({
    proposition: 'Bør navngitt produkt godkjennes?',
    specific_subject: 'Godkjenning av navngitt produkt',
    judgments: [
      { n: 1, argument_relevance: 'none', stance: 'none' },
      { n: 2, argument_relevance: 'direct', stance: 'against' },
      { n: 3, argument_relevance: 'indirect', stance: 'for' },
    ],
  }),
  3,
);
assert.ok(parsed);
const classified = classifyStrictArgumentJudgments(
  [
    { quote: 'Generelle systemer kan være nyttige.', stance: 'for' },
    { quote: 'Godkjenning bør avslås uten klare krav.', stance: 'against' },
    { quote: 'Høy fart svekker kravene til sikkerhet ved automatikk.', stance: 'against' },
  ],
  parsed!,
);
assert.equal(classified.filter((c) => c.argument_relevance !== 'none').length, 2);

const kept = applyStrictArgumentJudgments(
  [
    { quote: 'Generelle systemer kan være nyttige.', stance: 'for' },
    { quote: 'Godkjenning bør avslås uten klare krav.', stance: 'against' },
    { quote: 'Høy fart svekker kravene til sikkerhet ved automatikk.', stance: 'against' },
  ],
  parsed!,
);
assert.equal(kept.length, 2);

console.log('argument-strict-judgment.test.ts: ok');