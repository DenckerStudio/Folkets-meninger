/**
 * Norwegian query token expansion with word-boundary matching (no short fragments).
 */

const GEO_VARIANTS: Record<string, string[]> = {
  norge: ['norge', 'norsk', 'norske', 'norges'],
  norsk: ['norsk', 'norske', 'norge', 'norges'],
  norske: ['norske', 'norsk', 'norge'],
  eu: ['eu', 'euens', 'eus'],
  sverige: ['sverige', 'svensk', 'svenske', 'sveriges'],
};

const MIN_STEM_LENGTH = 5;
const MIN_VARIANT_LENGTH = 5;

const COMPOUND_RIGHT_MIN = 4;

const PRODUCTIVE_COMPOUND_SUFFIXES = [
  'jakt',
  'felling',
  'reklame',
  'støtte',
  'avgift',
  'vedtak',
  'forbud',
  'melding',
] as const;

/** Generisk morfologi for sammensatte norske søkeord (f.eks. ulvejakt → ulv). */
export function expandCompoundMorphologyStems(
  token: string,
  vocabulary: Set<string> = new Set(),
): string[] {
  const base = token.toLowerCase();
  const stems = new Set<string>();

  for (const suffix of PRODUCTIVE_COMPOUND_SUFFIXES) {
    if (!base.endsWith(suffix) || base.length <= suffix.length + 2) continue;
    const stem = base.slice(0, -suffix.length);
    if (stem.length < 3) continue;
    if (stem.length >= 5 || vocabulary.has(stem) || suffix === 'jakt' || suffix === 'felling') {
      stems.add(stem);
      if (stem.endsWith('e') && stem.length >= 4) stems.add(stem.slice(0, -1));
    }
  }

  if (base.length >= 11) {
    for (let i = 5; i <= Math.min(6, base.length - COMPOUND_RIGHT_MIN); i += 1) {
      const left = base.slice(0, i);
      const right = base.slice(i);
      if (right.length < COMPOUND_RIGHT_MIN) continue;
      const productiveRight = PRODUCTIVE_COMPOUND_SUFFIXES.some(
        (suf) => right === suf || right.startsWith(suf),
      );
      if (vocabulary.has(left) && productiveRight) stems.add(left);
    }
  }

  return [...stems].filter((s) => {
    if (s.length < 3) return false;
    if (s.length === 4 && !vocabulary.has(s)) return false;
    return true;
  });
}

function trimSuffix(word: string, suffix: string): string | null {
  if (word.length <= suffix.length + MIN_STEM_LENGTH - 1) return null;
  if (word.endsWith(suffix)) return word.slice(0, -suffix.length);
  return null;
}

export function buildCorpusVocabulary(corpusHays: string[]): Set<string> {
  const vocab = new Set<string>();
  for (const hay of corpusHays) {
    for (const token of hay
      .toLowerCase()
      .normalize('NFKC')
      .split(/[^a-zæøå]+/i)) {
      const t = token.trim();
      if (t.length >= 4) vocab.add(t);
    }
  }
  return vocab;
}

export type ExpandTokenOptions = {
  corpusVocabulary?: Set<string>;
};

/** Generate safe inflection variants (no arbitrary compound fragments). */
export function expandNorwegianToken(token: string, options: ExpandTokenOptions = {}): string[] {
  const base = token.toLowerCase();
  const vocab = options.corpusVocabulary;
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
    if (!stem || stem.length < MIN_STEM_LENGTH) continue;
    const stemInCorpus = Boolean(vocab?.has(stem));
    if (!stemInCorpus) continue;
    out.add(stem);
    if (`${stem}e`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}e`);
    if (`${stem}er`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}er`);
    if (`${stem}et`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}et`);
    if (`${stem}te`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}te`);
    if (`${stem}de`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}de`);
    if (`${stem}ning`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}ning`);
    if (`${stem}else`.length >= MIN_VARIANT_LENGTH) out.add(`${stem}else`);
  }

  if (base.endsWith('kjørende') || base.includes('kjørende')) {
    out.add('selvkjørende');
    out.add('selvkorende');
  }

  if (base.length >= 6 && base.endsWith('er')) {
    const ar = `${base.slice(0, -2)}ar`;
    if (ar.length >= MIN_VARIANT_LENGTH) out.add(ar);
  }
  if (base.length >= 6 && base.endsWith('ar')) {
    const er = `${base.slice(0, -2)}er`;
    if (er.length >= MIN_VARIANT_LENGTH) out.add(er);
  }

  if (base.endsWith('ning') && base.length >= 8) {
    const stem = base.slice(0, -4);
    if (stem.length >= MIN_STEM_LENGTH) {
      const stems = new Set<string>([stem]);
      if (!stem.endsWith('n')) stems.add(`${stem}n`);
      for (const s of stems) {
        for (const suf of ['er', 'et', 'ent', 'ende', 'ne', 'e', 'te', 'de', 't']) {
          const w = `${s}${suf}`;
          if (w.length >= MIN_VARIANT_LENGTH) out.add(w);
        }
      }
    }
  }

  if (base.length >= 10 && vocab && vocab.size > 0) {
    for (let i = 4; i <= base.length - 4; i += 1) {
      const left = base.slice(0, i);
      const right = base.slice(i);
      if (left.length >= 4 && right.length >= 4 && vocab.has(left) && vocab.has(right)) {
        out.add(left);
        out.add(right);
      }
    }
  }

  return [...out].filter((w) => {
    if (w === base) return w.length >= 3;
    return w.length >= MIN_VARIANT_LENGTH;
  });
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Match variant as whole word (long tokens) or at word start only (short tokens). */
export function haystackContainsVariant(haystack: string, variant: string): boolean {
  const v = variant.toLowerCase();
  if (!v) return false;
  const lower = haystack.toLowerCase();
  if (v.length >= MIN_VARIANT_LENGTH) {
    const re = new RegExp(`(?:^|[^a-zæøå])${escapeRegExp(v)}`, 'i');
    return re.test(lower);
  }
  if (v.length === 4) {
    const re = new RegExp(`(?:^|[^a-zæøå])${escapeRegExp(v)}(?:[^a-zæøå]|$)`, 'i');
    return re.test(lower);
  }
  if (v.length === 3) {
    const re = new RegExp(`(?:^|[^a-zæøå])${escapeRegExp(v)}`, 'i');
    return re.test(lower);
  }
  return false;
}

export function haystackMatchesExpandedTerms(haystack: string, terms: string[]): number {
  if (terms.length === 0) return 0;
  let matched = 0;
  for (const term of terms) {
    if (haystackContainsVariant(haystack, term)) matched += 1;
  }
  return matched;
}