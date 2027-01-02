import { expandNorwegianToken } from '@/lib/admin/research/sakssok/norwegian-query';
import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

const PROPOSITION_GENERIC_WORDS = new Set([
  'bør',
  'skal',
  'burde',
  'for',
  'eller',
  'mot',
  'være',
  'skulle',
  'innføres',
  'innføre',
  'forbud',
  'et',
  'det',
  'en',
  'av',
  'til',
  'og',
  'som',
  'med',
  'år',
  'norge',
  'stortinget',
  'politikerne',
  'reklame',
  'energi',
  'fossil',
]);

export function expandTopicTermsForProposition(problemStatement: string): string[] {
  const core = problemStatement.toLowerCase().normalize('NFKC').trim();
  const terms = new Set<string>(meaningfulQueryTerms(problemStatement));
  for (const token of core.split(/[^a-zæøå0-9]+/i).filter((t) => t.length >= 4)) {
    terms.add(token);
    for (const v of expandNorwegianToken(token)) {
      if (v.length >= 4) terms.add(v);
    }
    if (token.length >= 10) {
      for (let i = 5; i <= token.length - 5; i += 1) {
        const left = token.slice(0, i);
        const right = token.slice(i);
        if (left.length >= 5) terms.add(left);
        if (right.length >= 5) terms.add(right);
      }
    }
  }
  return [...terms];
}

function termAppearsInProposition(proposition: string, term: string): boolean {
  const prop = proposition.toLowerCase();
  const t = term.toLowerCase();
  if (t.length < 4) return false;
  if (prop.includes(t)) return true;
  if (t.length >= 6 && prop.includes(t.slice(0, t.length - 1))) return true;
  return false;
}

export function propositionAnchoredInSearch(
  proposition: string,
  problemStatement: string,
): boolean {
  const trimmed = proposition.trim();
  if (trimmed.length < 10) return false;
  const topicTerms = expandTopicTermsForProposition(problemStatement);
  const anchorHits = topicTerms.filter((t) => termAppearsInProposition(trimmed, t));
  if (anchorHits.length < 1) return false;

  const propWords = trimmed
    .toLowerCase()
    .replace(/[?!.:,«»"']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 6);

  const foreign = propWords.filter((w) => {
    if (PROPOSITION_GENERIC_WORDS.has(w)) return false;
    if (topicTerms.some((t) => w.includes(t) || t.includes(w))) return false;
    return true;
  });

  const problemWordCount = problemStatement.trim().split(/\s+/).filter(Boolean).length;
  const foreignLimit = problemWordCount <= 1 ? 1 : problemWordCount <= 3 ? 2 : 3;
  return foreign.length <= foreignLimit;
}

/** AI-proposisjon må ikke snevre inn bort fra brukerens formulering (f.eks. bare «kilometerbaserte» når søket er «bompenger»). */
export function propositionPreservesUserWording(
  proposition: string,
  problemStatement: string,
): boolean {
  const trimmed = proposition.trim();
  if (trimmed.length < 10) return false;
  const primary = meaningfulQueryTerms(problemStatement).filter(
    (t) => t.length >= 4 && !PROPOSITION_GENERIC_WORDS.has(t),
  );
  if (primary.length === 0) return propositionAnchoredInSearch(trimmed, problemStatement);
  const missing = primary.filter((t) => !termAppearsInProposition(trimmed, t));
  if (missing.length > 0) return false;

  const allowed = new Set(expandTopicTermsForProposition(problemStatement));
  const problemHay = problemStatement.toLowerCase();
  const propositionWords = trimmed
    .toLowerCase()
    .replace(/[?!.:,«»"']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5 && !PROPOSITION_GENERIC_WORDS.has(w));
  const narrowingExtras = propositionWords.filter((word) => {
    if (problemHay.includes(word)) return false;
    if ([...allowed].some((t) => termAppearsInProposition(word, t) || word.includes(t) || t.includes(word))) {
      return false;
    }
    return true;
  });
  if (narrowingExtras.some((w) => w.length >= 8)) return false;
  if (narrowingExtras.length >= 2) return false;

  return propositionAnchoredInSearch(trimmed, problemStatement);
}