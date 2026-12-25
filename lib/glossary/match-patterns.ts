import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

export type GlossaryMatchPattern = {
  slug: string;
  needle: string;
  needleLength: number;
  regex: RegExp;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BOUNDARY_CHAR = /[\p{L}\p{N}]/u;

/** Case-insensitive prefix match; use {@link hasGlossaryWordBoundaries} on the full haystack. */
export function glossaryNeedleRegex(needle: string): RegExp {
  const escaped = escapeRegExp(needle);
  return new RegExp(`^${escaped}`, 'iu');
}

export function hasGlossaryWordBoundaries(text: string, start: number, end: number): boolean {
  if (start > 0 && BOUNDARY_CHAR.test(text[start - 1]!)) {
    return false;
  }
  if (end < text.length && BOUNDARY_CHAR.test(text[end]!)) {
    return false;
  }
  return true;
}

function needlesForTerm(term: PublicPoliticalGlossaryTerm): string[] {
  const values = [term.term, ...term.aliases];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase('nb');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export function buildGlossaryMatchPatterns(terms: PublicPoliticalGlossaryTerm[]): GlossaryMatchPattern[] {
  const patterns: GlossaryMatchPattern[] = [];

  for (const term of terms) {
    for (const needle of needlesForTerm(term)) {
      patterns.push({
        slug: term.slug,
        needle,
        needleLength: needle.length,
        regex: glossaryNeedleRegex(needle),
      });
    }
  }

  patterns.sort((a, b) => b.needleLength - a.needleLength);
  return patterns;
}