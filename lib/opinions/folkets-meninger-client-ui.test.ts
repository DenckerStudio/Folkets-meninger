import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync(
  join(process.cwd(), 'components/opinions/folkets-meninger-client.tsx'),
  'utf-8',
);

assert.match(source, /sortOpinionsWithSystemTapering/);
assert.match(source, /countUserOpinionsByTopic/);

console.log('lib/opinions/folkets-meninger-client-ui.test.ts ok');