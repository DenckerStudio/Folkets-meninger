/**
 * Live4 argument judgment eval — kjør mot ekte Ollama når ANSWER_LLM_* er satt.
 * npm run eval:sakssok-arguments
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAnswerLlmConfigured, resolveAnswerLlmConfig } from '@/lib/blog/answer-llm';
import {
  judgeArgumentsWithStrictLocalAi,
  parseStrictArgumentJudgmentJson,
} from '@/lib/admin/research/sakssok/argument-strict-judgment';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(__dirname, 'fixtures/live4-argument-judgment-eval.json');

type EvalCase = {
  id: string;
  problem_statement: string;
  argument_proposition: string;
  title: string;
  expect_keep: boolean;
  draft_stance: 'for' | 'against';
  quote: string;
};

type EvalFile = {
  cases: EvalCase[];
};

function groupKey(c: EvalCase): string {
  return `${c.problem_statement}\0${c.argument_proposition}\0${c.title}`;
}

async function runLiveEval(): Promise<void> {
  const raw = JSON.parse(readFileSync(FIXTURE, 'utf8')) as EvalFile;
  const groups = new Map<string, EvalCase[]>();
  for (const c of raw.cases) {
    const key = groupKey(c);
    const list = groups.get(key) ?? [];
    list.push(c);
    groups.set(key, list);
  }

  let correct = 0;
  let total = 0;
  const failures: string[] = [];

  for (const [, cases] of groups) {
    const head = cases[0]!;
    const candidates = cases.map((c) => ({
      quote: c.quote,
      stance: c.draft_stance,
    }));
    const kept = await judgeArgumentsWithStrictLocalAi({
      problemStatement: head.problem_statement,
      argumentProposition: head.argument_proposition,
      title: head.title,
      sourceText: cases.map((c) => c.quote).join('\n'),
      candidates,
    });
    const keptQuotes = new Set(kept.map((k) => k.quote));
    for (const c of cases) {
      total += 1;
      const gotKeep = keptQuotes.has(c.quote);
      if (gotKeep === c.expect_keep) {
        correct += 1;
      } else {
        failures.push(
          `${c.id}: expected keep=${c.expect_keep} got keep=${gotKeep} :: ${c.quote.slice(0, 90)}…`,
        );
      }
    }
  }

  const score = total > 0 ? correct / total : 0;
  const config = resolveAnswerLlmConfig();
  const report = {
    model: config?.model,
    baseUrl: config?.baseUrl,
    correct,
    total,
    score,
    failures,
  };
  mkdirSync('/opt/cursor/artifacts', { recursive: true });
  writeFileSync('/opt/cursor/artifacts/sakssok-argument-judgment-eval.json', JSON.stringify(report, null, 2));
  console.log(`sakssok-argument-judgment eval: ${correct}/${total} (${(score * 100).toFixed(1)}%)`);
  if (failures.length > 0) {
    console.log('failures:');
    for (const f of failures) console.log(`  - ${f}`);
  }
  if (score < 0.85) {
    console.warn(
      `WARNING: eval score ${(score * 100).toFixed(1)}% below 85% aspirational target`,
    );
  }
}

function runOfflineParseSmoke(): void {
  const sample = JSON.stringify({
    proposition: 'Bør Tesla FSD godkjennes i Norge?',
    specific_subject: 'Nasjonal godkjenning av Tesla FSD',
    judgments: [{ n: 1, addresses_proposition: false, stance: 'none' }],
  });
  const parsed = parseStrictArgumentJudgmentJson(sample, 1);
  assert.ok(parsed);
  assert.equal(parsed!.judgments[0]?.addresses_proposition, false);
  console.log('argument-judgment.live4-eval.ts: offline parse ok (set ANSWER_LLM_URL for live eval)');
}

async function main() {
  if (!isAnswerLlmConfigured()) {
    runOfflineParseSmoke();
    return;
  }
  await runLiveEval();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});