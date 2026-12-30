import { meaningfulQueryTerms } from '@/lib/admin/research/sakssok/query-terms';

const TOPIC_SYNONYM_PHRASES: Record<string, string[]> = {
  fossilreklame: ['fossil', 'reklame', 'fossil energi', 'fossilreklame'],
  bompenger: ['bompenge', 'bompenger', 'veipakke'],
  tesla: ['tesla', 'fsd', 'selvkjøring', 'godkjenning', 'supervised'],
};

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
  }
  for (const [key, phrases] of Object.entries(TOPIC_SYNONYM_PHRASES)) {
    if (core.includes(key) || terms.has(key)) {
      for (const p of phrases) terms.add(p);
    }
  }
  if (/fossil/i.test(core) && /reklame/i.test(core)) {
    TOPIC_SYNONYM_PHRASES.fossilreklame.forEach((p) => terms.add(p));
  }
  if (/\b(tesla|fsd)\b/i.test(core) || /selvkjøring/i.test(core)) {
    TOPIC_SYNONYM_PHRASES.tesla.forEach((p) => terms.add(p));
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