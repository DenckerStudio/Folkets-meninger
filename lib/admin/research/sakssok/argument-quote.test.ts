import assert from 'node:assert/strict';
import {
  isBareTitleArgument,
  isCaseTitleOrFragmentArgument,
  isNonEvaluativeArgumentQuote,
} from '@/lib/admin/research/sakssok/argument-quote';

const title = 'Innst. 240 S (2026–2027) - stortinget.no';
const body =
  'Komiteens merknader Flertallet mener at bompenger er nødvendig for å finansiere veiprosjekter. Motstanderne advarer mot høyere kostnader for pendlere. '.repeat(
    3,
  );

assert.equal(isBareTitleArgument(title, title, body), true);
assert.equal(
  isBareTitleArgument(
    'Flertallet mener at bompenger er nødvendig for å finansiere veiprosjekter.',
    title,
    body,
  ),
  false,
);

assert.equal(
  isCaseTitleOrFragmentArgument(
    'Representantforslag fra stortingsrepresentantene Aasmund Aukrust og Marie Nordnes m.fl. om bostedsfritak for bompenger på Sollihøgda',
  ),
  true,
);
assert.equal(isCaseTitleOrFragmentArgument('om bostedsfritak for bompenger på Sollihøgda'), true);
assert.equal(
  isNonEvaluativeArgumentQuote(
    'I Meld. St. 25 (2014-2015) varslet den daværende regjeringen en bompengereform.',
  ),
  true,
);

console.log('lib/admin/research/sakssok/argument-quote.test.ts: ok');