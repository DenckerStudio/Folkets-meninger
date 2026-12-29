import assert from 'node:assert/strict';
import { isBareTitleArgument } from '@/lib/admin/research/sakssok/argument-quote';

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

console.log('lib/admin/research/sakssok/argument-quote.test.ts: ok');