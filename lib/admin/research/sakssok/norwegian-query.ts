/**
 * Norwegian-oriented query expansion for relevance scoring (not Tesla-specific).
 */

const GEO_VARIANTS: Record<string, string[]> = {
  norge: ['norge', 'norsk', 'norske', 'norges', 'norskregjering'],
  norsk: ['norsk', 'norske', 'norge', 'norges'],
  norske: ['norske', 'norsk', 'norge'],
  eu: ['eu', 'euens', 'eus'],
  sverige: ['sverige', 'svensk', 'svenske', 'sveriges'],
};

function trimSuffix(word: string, suffix: string): string | null {
  if (word.length <= suffix.length + 2) return null;
  if (word.endsWith(suffix)) return word.slice(0, -suffix.length);
  return null;
}

/** Generate inflection/compound variants for a single token. */
export function expandNorwegianToken(token: string): string[] {
  const base = token.toLowerCase();
  const out = new Set<string>([base]);
  if (GEO_VARIANTS[base]) {
    for (const v of GEO_VARIANTS[base]) out.add(v);
  }

  const suffixes = [
    'ning',
    'else',
    'het',
    'dom',
    'skap',
    'verk',
    'ende',
    'ende',
    'sjon',
    'jon',
    'lig',
    'ig',
    'er',
    'et',
    'te',
    'de',
    'ne',
    'en',
    'as',
    'es',
  ];
  for (const suf of suffixes) {
    const stem = trimSuffix(base, suf);
    if (stem && stem.length >= 4) {
      out.add(stem);
      out.add(`${stem}e`);
      out.add(`${stem}er`);
      out.add(`${stem}et`);
      out.add(`${stem}te`);
      out.add(`${stem}de`);
      out.add(`${stem}ning`);
      out.add(`${stem}else`);
    }
  }

  if (base.endsWith('kjørende') || base.includes('kjørende')) {
    out.add('selvkjørende');
    out.add('selvkorende');
    out.add('autonom');
  }
  if (base.includes('selv') && base.length >= 6) {
    out.add('selvkjørende');
  }

  // Simple compound splits (long tokens only).
  if (base.length >= 10) {
    for (let i = 4; i <= base.length - 4; i += 1) {
      out.add(base.slice(0, i));
      out.add(base.slice(i));
    }
  }

  return [...out].filter((w) => w.length >= 3);
}

const RELATED_LEXICON: Array<{ triggers: string[]; adds: string[] }> = [
  {
    triggers: ['godkjen', 'godkjenn', 'typegodkjen', 'tillat'],
    adds: ['godkjenning', 'godkjenner', 'godkjent', 'godkjenne', 'tillatelse', 'typegodkjenning'],
  },
  {
    triggers: ['selvkjør', 'kjørende', 'autonom', 'fsd', 'adp'],
    adds: ['selvkjørende', 'automatisk', 'kjøretøy', 'førerassistanse', 'typegodkjenning'],
  },
  {
    triggers: ['bil', 'kjøretøy', 'vegtrafikk', 'motor'],
    adds: ['bil', 'kjøretøy', 'vegtrafikk', 'trafikk', 'transport'],
  },
  {
    triggers: ['sosiale', 'sosial', 'medium', 'medier'],
    adds: ['sosiale', 'medier', 'barn', 'aldersgrense', 'mindreårige'],
  },
  {
    triggers: ['aldersgrense', 'alder'],
    adds: ['aldersgrense', 'mindreårige', 'barn', 'ungdom'],
  },
  {
    triggers: ['datasenter', 'datasentre', 'server'],
    adds: ['datasenter', 'datasentre', 'strøm', 'energi', 'kraft', 'forbruk'],
  },
  {
    triggers: ['strøm', 'energi', 'kraft'],
    adds: ['strøm', 'energi', 'kraft', 'forbruk', 'elektrisitet'],
  },
];

export function deterministicRelatedTerms(tokens: string[]): string[] {
  const hay = tokens.join(' ');
  const extra = new Set<string>();
  for (const row of RELATED_LEXICON) {
    if (row.triggers.some((t) => hay.includes(t))) {
      for (const a of row.adds) extra.add(a);
    }
  }
  return [...extra];
}

export function expandedSearchTerms(query: string, extra: string[] = []): string[] {
  const tokens = query
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^a-zæøå0-9]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const expanded = new Set<string>();
  for (const token of [...tokens, ...extra.map((e) => e.toLowerCase())]) {
    for (const v of expandNorwegianToken(token)) expanded.add(v);
  }
  for (const related of deterministicRelatedTerms([...expanded])) {
    for (const v of expandNorwegianToken(related)) expanded.add(v);
  }
  return [...expanded].filter((t) => t.length >= 3);
}

export function haystackMatchesExpandedTerms(haystack: string, terms: string[]): number {
  const hay = haystack.toLowerCase();
  if (terms.length === 0) return 0;
  let matched = 0;
  for (const term of terms) {
    if (hay.includes(term)) matched += 1;
  }
  return matched;
}