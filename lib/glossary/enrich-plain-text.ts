import type { GlossaryMatchPattern } from '@/lib/glossary/match-patterns';
import { buildGlossaryMatchPatterns, hasGlossaryWordBoundaries } from '@/lib/glossary/match-patterns';
import type { PublicPoliticalGlossaryTerm } from '@/lib/glossary/types';

export type GlossaryTextSegment =
  | { kind: 'text'; value: string }
  | { kind: 'term'; value: string; slug: string };

export type EnrichPlainTextOptions = {
  patterns?: GlossaryMatchPattern[];
  terms?: PublicPoliticalGlossaryTerm[];
  tryClaimSlug: (slug: string) => boolean;
};

function findMatchAt(
  text: string,
  index: number,
  patterns: GlossaryMatchPattern[],
): { pattern: GlossaryMatchPattern; length: number } | null {
  const slice = text.slice(index);
  for (const pattern of patterns) {
    const match = pattern.regex.exec(slice);
    if (!match || match.index !== 0 || match[0].length === 0) {
      continue;
    }
    const end = index + match[0].length;
    if (!hasGlossaryWordBoundaries(text, index, end)) {
      continue;
    }
    return { pattern, length: match[0].length };
  }
  return null;
}

export function enrichPlainText(text: string, options: EnrichPlainTextOptions): GlossaryTextSegment[] {
  const patterns =
    options.patterns ??
    (options.terms ? buildGlossaryMatchPatterns(options.terms) : []);

  if (!text || patterns.length === 0) {
    return [{ kind: 'text', value: text }];
  }

  const segments: GlossaryTextSegment[] = [];
  let i = 0;
  let plainStart = 0;

  while (i < text.length) {
    const hit = findMatchAt(text, i, patterns);
    if (!hit) {
      i += 1;
      continue;
    }

    if (!options.tryClaimSlug(hit.pattern.slug)) {
      i += 1;
      continue;
    }

    if (plainStart < i) {
      segments.push({ kind: 'text', value: text.slice(plainStart, i) });
    }
    segments.push({
      kind: 'term',
      value: text.slice(i, i + hit.length),
      slug: hit.pattern.slug,
    });
    i += hit.length;
    plainStart = i;
  }

  if (plainStart < text.length) {
    segments.push({ kind: 'text', value: text.slice(plainStart) });
  }

  return segments.length > 0 ? segments : [{ kind: 'text', value: '' }];
}