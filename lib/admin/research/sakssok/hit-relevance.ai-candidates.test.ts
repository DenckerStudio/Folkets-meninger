import assert from 'node:assert/strict';
import { buildAiRelevanceCandidateHits } from '@/lib/admin/research/sakssok/hit-relevance';
import { createRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

function hit(id: string, title: string, body = title): SakssokSourceHit {
  return {
    id,
    title,
    url: `https://example.com/${id}`,
    domain: 'example.com',
    snippet: body,
    bodyText: body,
    sourceType: 'media',
    publishedAt: null,
  };
}

const problem = 'Tesla FSD godkjenning i Norge';
const profile = createRelevanceProfile({ corpusHays: [], query: problem });

const strictOnly = hit(
  'strict',
  'Nye regler for godkjenning av FSD i Norge',
  'Transportstyret vurderer godkjenning av Tesla FSD i Norge med klare krav.',
);
const relaxedExtra = hit(
  'eu-tesla',
  'Grønt lys for delvis selvkjørende Teslaer i EU',
  'EU-kommisjonen åpner for delvis selvkjørende systemer; norsk godkjenning følger senere.',
);

const { deterministic, candidates } = buildAiRelevanceCandidateHits(
  [strictOnly, relaxedExtra],
  profile,
);
assert.ok(deterministic.some((h) => h.id === 'strict'));
assert.ok(
  candidates.some((h) => h.id === 'eu-tesla'),
  'relaxed compound match should widen AI candidate pool',
);

const bompengerProfile = createRelevanceProfile({ corpusHays: [], query: 'bompenger' });
const compoundHit = hit(
  'bom',
  'Høy bompengebelastning på E6',
  'Sjåfører reagerer på økt bompengebelastning langs E6.',
);
const { deterministic: detBom, candidates: candBom } = buildAiRelevanceCandidateHits(
  [compoundHit],
  bompengerProfile,
);
assert.ok(
  detBom.length + candBom.length >= 1,
  'bompengebelastning should match bompenger in relaxed pool',
);

console.log('lib/admin/research/sakssok/hit-relevance.ai-candidates.test.ts: ok');