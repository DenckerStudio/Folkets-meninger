import assert from 'node:assert/strict';
import { enrichPlainText } from '@/lib/glossary/enrich-plain-text';
import { buildGlossaryMatchPatterns } from '@/lib/glossary/match-patterns';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

const terms: PublicPoliticalGlossaryTerm[] = [
  {
    slug: 'innstilling',
    term: 'Innstilling',
    aliases: [],
    short_definition: 'Forslag fra komité.',
    category: 'stortinget',
  },
];

const patterns = buildGlossaryMatchPatterns(terms);

function pageClaimFactory() {
  const seen = new Set<string>();
  return (slug: string) => {
    if (seen.has(slug)) return false;
    seen.add(slug);
    return true;
  };
}

const tryClaimSlug = pageClaimFactory();

const blockA = enrichPlainText('Komitéens innstilling var klar.', { patterns, tryClaimSlug });
const blockB = enrichPlainText('Senere utdypes innstilling i dokumentet.', { patterns, tryClaimSlug });

assert.equal(blockA.filter((s) => s.kind === 'term').length, 1);
assert.equal(blockB.filter((s) => s.kind === 'term').length, 0);

console.log('lib/glossary/page-scope-claim.test.ts ok');