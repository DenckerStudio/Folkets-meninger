import assert from 'node:assert/strict';
import {
  buildGlossaryMatchPatterns,
  glossaryNeedleRegex,
  hasGlossaryWordBoundaries,
} from '@/lib/glossary/match-patterns';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

const terms: PublicPoliticalGlossaryTerm[] = [
  {
    slug: 'kortvedtak',
    term: 'Kortvedtak',
    aliases: ['kort'],
    short_definition: 'Kort vedtak.',
    category: 'stortinget',
  },
  {
    slug: 'kort',
    term: 'Kort',
    aliases: [],
    short_definition: 'Kort forklaring.',
    category: 'stortinget',
  },
];

const patterns = buildGlossaryMatchPatterns(terms);
const needles = patterns.map((p) => p.needle);

assert.ok(needles.indexOf('Kortvedtak') < needles.indexOf('Kort'), 'longest needles sort first');

const re = glossaryNeedleRegex('Innstilling');
assert.ok(re.test('Innstilling her'));
assert.ok(hasGlossaryWordBoundaries('en Innstilling her', 3, 14));
assert.ok(!hasGlossaryWordBoundaries('ikkekortvedtak', 4, 14));

console.log('lib/glossary/match-patterns.test.ts ok');