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
  const byTopic = new Map<string, { correct: number; total: number }>();

  function topicKey(c: EvalCase): string {
    const p = c.problem_statement.toLowerCase();
    if (p.includes('tesla') || p.includes('fsd')) return 'tesla';
    if (p.includes('bompenger') || p.includes('bompengar')) return 'bompenger';
    if (p.includes('fossil')) return 'fossilreklame';
    return c.problem_statement.slice(0, 40);
  }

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
      const key = topicKey(c);
      const bucket = byTopic.get(key) ?? { correct: 0, total: 0 };
      bucket.total += 1;
      if (gotKeep === c.expect_keep) {
        correct += 1;
        bucket.correct += 1;
      } else {
        failures.push(
          `${c.id}: expected keep=${c.expect_keep} got keep=${gotKeep} :: ${c.quote.slice(0, 90)}…`,
        );
      }
      byTopic.set(key, bucket);
    }
  }

  const score = total > 0 ? correct / total : 0;
  const topicScores = Object.fromEntries(
    [...byTopic.entries()].map(([k, v]) => [
      k,
      { correct: v.correct, total: v.total, score: v.total > 0 ? v.correct / v.total : 0 },
    ]),
  );
  const config = resolveAnswerLlmConfig();
  const report = {
    model: config?.model,
    baseUrl: config?.baseUrl,
    correct,
    total,
    score,
    topicScores,
    failures,
  };
  mkdirSync('/opt/cursor/artifacts', { recursive: true });
  writeFileSync('/opt/cursor/artifacts/sakssok-argument-judgment-eval.json', JSON.stringify(report, null, 2));
  console.log(`sakssok-argument-judgment eval: ${correct}/${total} (${(score * 100).toFixed(1)}%)`);
  for (const [topic, v] of Object.entries(topicScores)) {
    console.log(`  ${topic}: ${v.correct}/${v.total}`);
  }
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
    proposition: 'Bør plastposeavgift innføres i dagligvarehandelen?',
    specific_subject: 'Plastposeavgift i dagligvare',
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