/**
 * Live4 + holdout + e2e argument judgment eval — kjør mot ekte Ollama når ANSWER_LLM_* er satt.
 * npm run eval:sakssok-arguments
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAnswerLlmConfigured, resolveAnswerLlmConfig } from '@/lib/blog/answer-llm';
import {
  argumentRelevanceInMainLists,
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

function resolveGroupSource(fixturesDir: string, group: SourceGroup | undefined): string {
  if (!group) return '';
  if (group.source_text?.trim()) return group.source_text.trim();
  if (group.source_file?.trim()) {
    return readFileSync(join(fixturesDir, group.source_file.trim()), 'utf8').trim();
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
  return resolveGroupSource(FIXTURE_DIR, row);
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
  mainRecall: number;
  mainPrecisionOnDrops: number;
  topicScores: Record<string, { correct: number; total: number; score: number }>;
  failures: string[];
  positives: { inMain: number; total: number };
  negatives: { absentFromMain: number; total: number; falseInMain: string[] };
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
  let posInMain = 0;
  let negTotal = 0;
  let negAbsentFromMain = 0;
  const falseInMain: string[] = [];
  const failures: string[] = [];
  const byTopic = new Map<string, { correct: number; total: number }>();

  for (const [, groupCases] of groups) {
    const head = groupCases[0]!;
    const candidates = groupCases.map((c) => ({
      quote: c.quote,
      stance: c.draft_stance,
    }));
    const sourceBody = lookupGroupSource(sourceGroups, head);
    const sourceText = sourceBody.length > 0 ? sourceBody : groupCases.map((c) => c.quote).join('\n');
    const classified = await judgeArgumentsWithStrictLocalAi({
      problemStatement: head.problem_statement,
      argumentProposition: head.argument_proposition,
      title: head.title,
      sourceText,
      candidates,
    });
    const mainQuotes = new Set(
      classified
        .filter((row) => argumentRelevanceInMainLists(row.argument_relevance))
        .map((k) => k.quote),
    );
    for (const c of groupCases) {
      total += 1;
      const inMain = mainQuotes.has(c.quote);
      const key = topicKey(c);
      const bucket = byTopic.get(key) ?? { correct: 0, total: 0 };
      bucket.total += 1;
      if (c.expect_keep) {
        posTotal += 1;
        if (inMain) posInMain += 1;
      } else {
        negTotal += 1;
        if (!inMain) negAbsentFromMain += 1;
        else falseInMain.push(c.id);
      }
      const expectInMain = c.expect_keep;
      if (inMain === expectInMain) {
        correct += 1;
        bucket.correct += 1;
      } else {
        failures.push(
          `${c.id}: expected inMain=${expectInMain} got inMain=${inMain} :: ${c.quote.slice(0, 90)}…`,
        );
      }
      byTopic.set(key, bucket);
    }
  }

  const mainRecall = posTotal > 0 ? posInMain / posTotal : 1;
  const mainPrecisionOnDrops =
    negTotal > 0 ? negAbsentFromMain / negTotal : 1;

  const topicScores = Object.fromEntries(
    [...byTopic.entries()].map(([k, v]) => [
      k,
      { correct: v.correct, total: v.total, score: v.total > 0 ? v.correct / v.total : 0 },
    ]),
  );
  return {
    correct,
    total,
    mainRecall,
    mainPrecisionOnDrops,
    topicScores,
    failures,
    positives: { inMain: posInMain, total: posTotal },
    negatives: { absentFromMain: negAbsentFromMain, total: negTotal, falseInMain },
  };
}

function checkAcceptance(suites: Record<string, SuiteResult>): {
  ok: boolean;
  messages: string[];
} {
  const messages: string[] = [];
  let ok = true;

  const live4 = suites.live4;
  if (live4) {
    const tesla = live4.topicScores.tesla;
    if (!tesla || tesla.total < 7 || tesla.correct < 7) {
      ok = false;
      messages.push(
        `Tesla generic statements must not appear in main lists (7/7); got ${tesla ? `${tesla.correct}/${tesla.total}` : 'missing'}`,
      );
    }
    if (live4.mainRecall < 0.9) {
      ok = false;
      messages.push(
        `live4 main-list recall must be ≥90% (got ${(live4.mainRecall * 100).toFixed(1)}% ${live4.positives.inMain}/${live4.positives.total})`,
      );
    }
  }

  const e2e = suites.e2e;
  if (e2e) {
    if (e2e.mainRecall < 0.9) {
      ok = false;
      messages.push(
        `e2e main-list recall must be ≥90% (got ${(e2e.mainRecall * 100).toFixed(1)}% ${e2e.positives.inMain}/${e2e.positives.total})`,
      );
    }
  }

  const holdout = suites.holdout;
  if (holdout && holdout.negatives.falseInMain.length > 0) {
    ok = false;
    messages.push(
      `holdout: drops must not appear in main (${holdout.negatives.falseInMain.join(', ')})`,
    );
  }

  return { ok, messages };
}

async function runLiveEval(): Promise<void> {
  const suites: Array<{ label: string; cases: EvalCase[]; sourceGroups?: SourceGroup[] }> = [];
  for (const path of FIXTURE_PATHS) {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as EvalFile;
    const label = raw.suite ?? (path.includes('holdout') ? 'holdout' : path.includes('e2e') ? 'e2e' : 'live4');
    suites.push({ label, cases: raw.cases, sourceGroups: raw.source_groups });
  }

  const config = resolveAnswerLlmConfig();
  const reports: Record<string, unknown> = {
    model: config?.model,
    baseUrl: config?.baseUrl,
    suites: {} as Record<string, unknown>,
  };
  const suiteResults: Record<string, SuiteResult> = {};

  for (const { label, cases, sourceGroups } of suites) {
    const result = await runSuite(label, cases, sourceGroups);
    suiteResults[label] = result;
    const score = result.total > 0 ? result.correct / result.total : 0;
    console.log(
      `sakssok-argument-judgment eval [${label}]: ${result.correct}/${result.total} (${(score * 100).toFixed(1)}%) mainRecall=${(result.mainRecall * 100).toFixed(1)}% mainDropPrecision=${(result.mainPrecisionOnDrops * 100).toFixed(1)}%`,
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
      mainRecall: result.mainRecall,
      mainPrecisionOnDrops: result.mainPrecisionOnDrops,
      topicScores: result.topicScores,
      positives: result.positives,
      negatives: result.negatives,
      failures: result.failures,
    };
  }

  const acceptance = checkAcceptance(suiteResults);
  (reports as { acceptance?: unknown }).acceptance = {
    ok: acceptance.ok,
    messages: acceptance.messages,
  };
  if (!acceptance.ok) {
    console.error('ACCEPTANCE FAILED:');
    for (const m of acceptance.messages) console.error(`  - ${m}`);
  } else {
    console.log(
      'ACCEPTANCE: ok (Tesla 7/7 not in main; live4+e2e main recall ≥90%)',
    );
  }

  mkdirSync('/opt/cursor/artifacts', { recursive: true });
  writeFileSync(
    '/opt/cursor/artifacts/sakssok-argument-judgment-eval.json',
    JSON.stringify(reports, null, 2),
  );

  if (!acceptance.ok) {
    process.exit(1);
  }
}

function runOfflineParseSmoke(): void {
  const sample = JSON.stringify({
    proposition: 'Bør plastposeavgift innføres i dagligvarehandelen?',
    specific_subject: 'Plastposeavgift i dagligvare',
    judgments: [{ n: 1, argument_relevance: 'none', stance: 'none' }],
  });
  const parsed = parseStrictArgumentJudgmentJson(sample, 1);
  assert.ok(parsed);
  assert.equal(parsed!.judgments[0]?.addresses_proposition, false);
  assert.equal(parsed!.judgments[0]?.argument_relevance, 'none');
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