import assert from 'node:assert/strict';
import { enrichPlainText } from '@/lib/glossary/enrich-plain-text';
import { buildGlossaryMatchPatterns } from '@/lib/glossary/match-patterns';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

const terms: PublicPoliticalGlossaryTerm[] = [
  {
    slug: 'kortvedtak',
    term: 'Kortvedtak',
    aliases: ['kortvedtaket'],
    short_definition: 'Kort oppsummering av vedtaket.',
    category: 'stortinget',
  },
  {
    slug: 'innstilling',
    term: 'Innstilling',
    aliases: [],
    short_definition: 'Forslag fra komité.',
    category: 'stortinget',
  },
  {
    slug: 'proposisjon',
    term: 'Proposisjon',
    aliases: [],
    short_definition: 'Forslag fra regjeringen.',
    category: 'lovgivning',
  },
];

function claimAll() {
  const seen = new Set<string>();
  return (slug: string) => {
    if (seen.has(slug)) return false;
    seen.add(slug);
    return true;
  };
}

const patterns = buildGlossaryMatchPatterns(terms);

assert.deepEqual(
  enrichPlainText('Før Kortvedtak og kortvedtak igjen.', {
    patterns,
    tryClaimSlug: claimAll(),
  }).filter((s) => s.kind === 'term'),
  [{ kind: 'term', value: 'Kortvedtak', slug: 'kortvedtak' }],
);

assert.equal(
  enrichPlainText('ikkekortvedtak', { patterns, tryClaimSlug: claimAll() }).length,
  1,
);

assert.deepEqual(
  enrichPlainText('Etter behandling kom en innstilling fra komitéen.', {
    patterns,
    tryClaimSlug: claimAll(),
  }).find((s) => s.kind === 'term'),
  { kind: 'term', value: 'innstilling', slug: 'innstilling' },
);

assert.ok(
  enrichPlainText('Prop. L er en proposisjon.', { patterns, tryClaimSlug: claimAll() }).some(
    (s) => s.kind === 'term' && s.slug === 'proposisjon',
  ),
);

const crossParagraphClaim = claimAll();
enrichPlainText('Innstilling i avsnitt ett.', { patterns, tryClaimSlug: crossParagraphClaim });
const second = enrichPlainText('Ny innstilling i avsnitt to.', { patterns, tryClaimSlug: crossParagraphClaim });
assert.equal(second.filter((s) => s.kind === 'term').length, 0);

console.log('lib/glossary/enrich-plain-text.test.ts ok');