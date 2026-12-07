import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { routes } from '@/lib/routes';
import {
  METHODOLOGY_DISTRIBUTION_AWAITING_MESSAGE,
  METHODOLOGY_MIN_AGGREGATE_N,
} from '@/lib/trust/methodology-content';

assert.equal(routes.omMetode, '/om/metode');
assert.equal(METHODOLOGY_MIN_AGGREGATE_N, 5);
assert.match(METHODOLOGY_DISTRIBUTION_AWAITING_MESSAGE, /5/);

const pageSrc = readFileSync(join(process.cwd(), 'app/om/metode/page.tsx'), 'utf8');
assert.match(pageSrc, /routes\.omMetode/);
assert.match(pageSrc, /routes\.personvern/);
assert.match(pageSrc, /routes\.omAi/);
assert.match(pageSrc, /relatedNavAriaLabel=/);

const linkSrc = readFileSync(
  join(process.cwd(), 'components/trust/poll-methodology-link.tsx'),
  'utf8',
);
assert.match(linkSrc, /Slik regner vi tallene/);

console.log('lib/trust/methodology-page.test.ts: ok');