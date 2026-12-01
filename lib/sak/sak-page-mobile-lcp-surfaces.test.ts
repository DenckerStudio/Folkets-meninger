import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pageSrc = readFileSync(join(process.cwd(), 'app/dashboard/sak/[id]/page.tsx'), 'utf8');
const layoutSrc = readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8');

assert.doesNotMatch(
  pageSrc,
  /FadeIn/,
  'Sak-siden skal ikke pakke LCP-innhold i FadeIn (opacity 0 + motion/hydrering)',
);

assert.match(layoutSrc, /display:\s*['"]swap['"]/, 'Root-font skal bruke font-display swap');

console.log('lib/sak/sak-page-mobile-lcp-surfaces.test.ts: ok');