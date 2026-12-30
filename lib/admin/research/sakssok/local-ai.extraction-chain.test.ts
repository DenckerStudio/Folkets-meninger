import assert from 'node:assert/strict';
import { extractArgumentsFromSourceWithLocalAi } from '@/lib/admin/research/sakssok/local-ai';

const SOURCE =
  'Komiteen mener at fossilreklame bør forbys i det offentlige rom. Enkelte aktører advarer mot forbud fordi de frykter lavere omsetning.';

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

async function runWithTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return await Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('test timeout — mulig vranglås')), ms),
    ),
  ]);
}

async function run() {
  process.env.ANSWER_LLM_URL = 'http://answer-llm-mock.test';
  process.env.ANSWER_LLM_MODEL = 'mock-model';

  const extractJson = JSON.stringify({
    arguments: [
      {
        quote: 'Komiteen mener at fossilreklame bør forbys i det offentlige rom.',
        stance: 'for',
      },
      {
        quote: 'Enkelte aktører advarer mot forbud fordi de frykter lavere omsetning.',
        stance: 'against',
      },
    ],
  });
  const verifyJson = JSON.stringify({
    proposition: 'Bør fossilreklame forbys?',
    specific_subject: 'Forbud mot reklame for fossil energi',
    judgments: [
      { n: 1, addresses_proposition: true, stance: 'for' },
      { n: 2, addresses_proposition: true, stance: 'against' },
    ],
  });

  const fetchImpl = mockFetch([extractJson, verifyJson]);
  const result = await runWithTimeout(
    extractArgumentsFromSourceWithLocalAi(
      {
        problemStatement: 'forbud mot fossilreklame',
        argumentProposition: 'Bør fossilreklame forbys?',
        title: 'Debatt',
        sourceText: SOURCE,
      },
      { fetchImpl },
    ),
    8_000,
  );

  assert.equal(result.kind, 'ok');
  if (result.kind === 'ok') {
    assert.equal(result.arguments.length, 2);
    assert.equal(result.arguments[0]?.stance, 'for');
    assert.equal(result.arguments[1]?.stance, 'against');
  }

  console.log('lib/admin/research/sakssok/local-ai.extraction-chain.test.ts: ok');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});