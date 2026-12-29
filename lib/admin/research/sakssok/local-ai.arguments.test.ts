import assert from 'node:assert/strict';
import { buildExtractedArgumentsFromLlmRows } from '@/lib/admin/research/sakssok/local-ai';

const source =
  'Komiteen mener at fossilreklame bør forbys i det offentlige rom. Enkelte aktører advarer mot forbud fordi de frykter lavere omsetning.';

const parsed = buildExtractedArgumentsFromLlmRows(
  [
    {
      quote: 'Komiteen mener at fossilreklame bør forbys i det offentlige rom.',
      stance: 'for',
      holder: 'Fiktiv Komité',
    },
    {
      quote: 'Enkelte aktører advarer mot forbud fordi de frykter lavere omsetning.',
      stance: 'ukjent',
    },
    {
      quote: 'Dette sitatet finnes ikke i kilden overhodet.',
      stance: 'against',
    },
  ],
  source,
);

assert.equal(parsed.length, 1);
assert.equal(parsed[0]?.stance, 'for');
assert.equal(parsed[0]?.holder, undefined);

const withHolder = buildExtractedArgumentsFromLlmRows(
  [
    {
      quote: 'Enkelte aktører advarer mot forbud fordi de frykter lavere omsetning.',
      stance: 'mot',
      holder: 'aktører',
    },
  ],
  source,
);
assert.equal(withHolder.length, 1);
assert.equal(withHolder[0]?.stance, 'against');
assert.equal(withHolder[0]?.holder, 'aktører');

console.log('lib/admin/research/sakssok/local-ai.arguments.test.ts: ok');