/**
 * Live4 + holdout + e2e argument judgment eval — kjør mot ekte Ollama når ANSWER_LLM_* er satt.
 * npm run eval:sakssok-arguments
 *
 * Kilde: fixtures/source_groups + .txt (ingen group_contexts / hints). e2e er informativ — ingen CI-gate.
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
const FIXTURE_DIR = join(__dirname, 'fixtures');
const FIXTURE_PATHS = [
  join(FIXTURE_DIR, 'live4-argument-judgment-eval.json'),
  join(FIXTURE_DIR, 'holdout-argument-judgment-eval.json'),
  join(FIXTURE_DIR, 'e2e-argument-judgment-eval.json'),
];

type EvalCase = {
  id: string;
  problem_statement: string;
  argument_proposition: string;
  title: string;
  expect_keep: boolean;
  draft_stance: 'for' | 'against';
  quote: string;
};

type SourceGroup = {
  problem_statement: string;
  argument_proposition: string;
  title: string;
  source_text?: string;
  source_file?: string;
};

type EvalFile = {
  suite?: string;
  source_groups?: SourceGroup[];
  cases: EvalCase[];
};

function resolveGroupSource(group: SourceGroup | undefined): string {
  if (!group) return '';
  if (group.source_text?.trim()) return group.source_text.trim();
  if (group.source_file?.trim()) {
    return readFileSync(join(FIXTURE_DIR, group.source_file.trim()), 'utf8').trim();
  }
  return '';
}

function lookupGroupSource(contexts: SourceGroup[] | undefined, head: EvalCase): string {
  const row = contexts?.find(
    (c) =>
      c.problem_statement === head.problem_statement &&
      c.argument_proposition === head.argument_proposition &&
      c.title === head.title,
  );
  return resolveGroupSource(row);
}

function groupKey(c: EvalCase): string {
  return `${c.problem_statement}\0${c.argument_proposition}\0${c.title}`;
}

function topicKey(c: EvalCase): string {
  const p = c.problem_statement.toLowerCase();
  if (p.includes('tesla') || p.includes('fsd')) return 'tesla';
  if (p.includes('bompenger') || p.includes('bompengar')) return 'bompenger';
  if (p.includes('fossil')) return 'fossilreklame';
  if (p.includes('mobilforbud')) return 'mobilforbud';
  if (p.includes('eiendomsskatt')) return 'eiendomsskatt';
  if (p.includes('ulve') || p.includes('ulv')) return 'ulvejakt';
  if (p.includes('moms') && p.includes('elbil')) return 'moms-elbil';
  if (p.includes('sentralisering') && p.includes('politi')) return 'politi';
  return c.problem_statement.slice(0, 40);
}

type SuiteResult = {
  correct: number;
  total: number;
  recall: number;
  precisionOnDrops: number;
  topicScores: Record<string, { correct: number; total: number; score: number }>;
  failures: string[];
};

async function runSuite(
  label: string,
  cases: EvalCase[],
  sourceGroups?: SourceGroup[],
): Promise<SuiteResult> {
  const groups = new Map<string, EvalCase[]>();
  for (const c of cases) {
    const key = groupKey(c);
    const list = groups.get(key) ?? [];
    list.push(c);
    groups.set(key, list);
  }

  let correct = 0;
  let total = 0;
  let posTotal = 0;
  let posKept = 0;
  let negTotal = 0;
  let negDropped = 0;
  const failures: string[] = [];
  const byTopic = new Map<string, { correct: number; total: number }>();

  for (const [, groupCases] of groups) {
    const head = groupCases[0]!;
    const candidates = groupCases.map((c) => ({
      quote: c.quote,
      stance: c.draft_stance,
    }));
    const sourceBody = lookupGroupSource(sourceGroups, head);
    const sourceText =
      sourceBody.length > 0 ? sourceBody : groupCases.map((c) => c.quote).join('\n');
    const kept = await judgeArgumentsWithStrictLocalAi({
      problemStatement: head.problem_statement,
      argumentProposition: head.argument_proposition,
      title: head.title,
      sourceText,
      candidates,
    });
    const keptQuotes = new Set(kept.map((k) => k.quote));
    for (const c of groupCases) {
      total += 1;
      const gotKeep = keptQuotes.has(c.quote);
      const key = topicKey(c);
      const bucket = byTopic.get(key) ?? { correct: 0, total: 0 };
      bucket.total += 1;
      if (c.expect_keep) {
        posTotal += 1;
        if (gotKeep) posKept += 1;
      } else {
        negTotal += 1;
        if (!gotKeep) negDropped += 1;
      }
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

  const recall = posTotal > 0 ? posKept / posTotal : 1;
  const precisionOnDrops = negTotal > 0 ? negDropped / negTotal : 1;

  const topicScores = Object.fromEntries(
    [...byTopic.entries()].map(([k, v]) => [
      k,
      { correct: v.correct, total: v.total, score: v.total > 0 ? v.correct / v.total : 0 },
    ]),
  );
  return { correct, total, recall, precisionOnDrops, topicScores, failures };
}

async function runLiveEval(): Promise<void> {
  const suites: Array<{ label: string; cases: EvalCase[]; sourceGroups?: SourceGroup[] }> =
    [];
  for (const path of FIXTURE_PATHS) {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as EvalFile;
    const label =
      raw.suite ?? (path.includes('holdout') ? 'holdout' : path.includes('e2e') ? 'e2e' : 'live4');
    suites.push({ label, cases: raw.cases, sourceGroups: raw.source_groups });
  }

  const config = resolveAnswerLlmConfig();
  const reports: Record<string, unknown> = {
    model: config?.model,
    baseUrl: config?.baseUrl,
    informational: 'e2e suite is not gated; live4/holdout scores are reported only',
    suites: {} as Record<string, unknown>,
  };

  for (const { label, cases, sourceGroups } of suites) {
    const result = await runSuite(label, cases, sourceGroups);
    const score = result.total > 0 ? result.correct / result.total : 0;
    console.log(
      `sakssok-argument-judgment eval [${label}]: ${result.correct}/${result.total} (${(score * 100).toFixed(1)}%) recall=${(result.recall * 100).toFixed(1)}% dropPrecision=${(result.precisionOnDrops * 100).toFixed(1)}%`,
    );
    for (const [topic, v] of Object.entries(result.topicScores)) {
      console.log(`  ${topic}: ${v.correct}/${v.total}`);
    }
    if (result.failures.length > 0) {
      console.log(`failures [${label}]:`);
      for (const f of result.failures) console.log(`  - ${f}`);
    }
    (reports.suites as Record<string, unknown>)[label] = {
      correct: result.correct,
      total: result.total,
      score,
      recall: result.recall,
      precisionOnDrops: result.precisionOnDrops,
      topicScores: result.topicScores,
      failures: result.failures,
    };
  }

  mkdirSync('/opt/cursor/artifacts', { recursive: true });
  writeFileSync(
    '/opt/cursor/artifacts/sakssok-argument-judgment-eval.json',
    JSON.stringify(reports, null, 2),
  );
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