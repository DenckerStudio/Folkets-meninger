import assert from 'node:assert/strict';
import {
  applyArgumentVerificationItems,
  buildExtractedArgumentsFromLlmRows,
} from '@/lib/admin/research/sakssok/local-ai';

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

const critiqueSource =
  'Bompengene bør økes for å finansiere veivedlikehold. Motstanderne mener bompengene treffer urettferdig. Tallene for 2024 viser økt trafikk.';
const drafts = buildExtractedArgumentsFromLlmRows(
  [
    {
      quote: 'Bompengene bør økes for å finansiere veivedlikehold.',
      stance: 'against',
    },
    {
      quote: 'Tallene for 2024 viser økt trafikk.',
      stance: 'for',
    },
    {
      quote: 'Motstanderne mener bompengene treffer urettferdig.',
      stance: 'for',
    },
  ],
  critiqueSource,
);
const verified = applyArgumentVerificationItems(
  drafts,
  [
    { n: 1, stance: 'for' },
    { n: 2, stance: 'drop' },
    { n: 3, stance: 'against' },
  ],
  critiqueSource,
);
assert.equal(verified.length, 2);
assert.equal(verified[0]?.stance, 'for');
assert.equal(verified[1]?.stance, 'against');

console.log('lib/admin/research/sakssok/local-ai.arguments.test.ts: ok');