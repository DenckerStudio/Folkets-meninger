import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const pageSrc = readFileSync(join(process.cwd(), 'app/dashboard/sak/[id]/page.tsx'), 'utf8');
const deferredSrc = readFileSync(join(process.cwd(), 'app/dashboard/sak/[id]/sak-page-deferred.tsx'), 'utf8');
const layoutSrc = readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8');

assert.doesNotMatch(
  pageSrc,
  /FadeIn/,
  'Sak-siden skal ikke pakke LCP-innhold i FadeIn (opacity 0 + motion/hydrering)',
);

assert.match(pageSrc, /SakKortFortalt/, 'Kort fortalt skal rendres i page (første flush)');
assert.match(pageSrc, /Suspense[\s\S]*SakPageDeferred/, 'Tunge datafeeds skal streames via Suspense');
assert.doesNotMatch(
  pageSrc,
  /fetchSakVoteringer|fetchSimilarSakerWithStatus/,
  'Treg votering-/similar-henting skal ikke blokkere hero i page.tsx',
);

assert.match(deferredSrc, /fetchSakVoteringer/, 'Deferred henter voteringer');

assert.match(
  layoutSrc,
  /display:\s*['"](?:swap|optional)['"]/,
  'Root-font skal bruke font-display swap eller optional',
);

console.log('lib/sak/sak-page-mobile-lcp-surfaces.test.ts: ok');