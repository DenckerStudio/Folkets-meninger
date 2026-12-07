import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(
  join(process.cwd(), 'components/polls/avstemninger-sections.tsx'),
  'utf8',
);

assert.match(src, /Åpne nå/);
assert.match(src, /Aksjoner/);
assert.match(src, /Avsluttet \(\{items\.length\}\)/);
assert.match(src, /<details/);
assert.match(src, /VisFlereListFooter/);
assert.match(src, /actions\.length > 0/);
assert.match(src, /Ingen åpne avstemninger akkurat nå/);
assert.match(src, /min-h-11/);

console.log('lib/polls/avstemninger-sections.test.ts: ok');