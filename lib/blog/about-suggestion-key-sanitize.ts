/** Samme mønster som `about_blog_suggestions.suggestion_key` i databasen. */
export const ABOUT_SUGGESTION_KEY_RE = /^[a-z0-9:_-]{3,160}$/;

const DEFAULT_EDITORIAL_PREFIX = 'trafikk:';

function collapseSeparators(value: string): string {
  return value
    .replace(/-+/g, '-')
    .replace(/_+/g, '_')
    .replace(/:+/g, ':')
    .replace(/^[-_:]+|[-_:]+$/g, '');
}

function clipSuggestionKey(value: string): string {
  if (value.length <= 160) return value;
  return collapseSeparators(value.slice(0, 160));
}

function normalizeKeyCharacters(raw: string): string {
  let key = raw.trim().toLocaleLowerCase('nb');
  key = key
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a');
  key = key.replace(/[^a-z0-9:_-]+/g, '-');
  return collapseSeparators(key);
}

type SanitizeAboutSuggestionKeyOptions = {
  fallbackIndex?: number;
  fallbackKey?: string;
  /** Når satt (default `trafikk:`): sørg for at nøkkelen starter med prefix. Tom streng = ingen prefix-tvang. */
  requiredPrefix?: string;
};

/**
 * Normaliserer forslagsnøkler til databasens CHECK-mønster.
 */
export function sanitizeAboutSuggestionKey(
  raw: string,
  options: SanitizeAboutSuggestionKeyOptions = {},
): string {
  const requiredPrefix =
    options.requiredPrefix === undefined ? DEFAULT_EDITORIAL_PREFIX : options.requiredPrefix;
  const fallbackIndex = options.fallbackIndex ?? 0;
  const fallback =
    options.fallbackKey ??
    (requiredPrefix === '' ? `gen-${fallbackIndex}` : `trafikk:ai-${fallbackIndex}`);

  let key = normalizeKeyCharacters(raw);

  if (requiredPrefix && key && !key.startsWith(requiredPrefix)) {
    key = collapseSeparators(`${requiredPrefix}${key}`);
  }

  key = clipSuggestionKey(key);

  if (key.length >= 3 && ABOUT_SUGGESTION_KEY_RE.test(key)) {
    return key;
  }

  const fallbackNormalized = normalizeKeyCharacters(fallback);
  if (fallbackNormalized.length >= 3 && ABOUT_SUGGESTION_KEY_RE.test(fallbackNormalized)) {
    return fallbackNormalized;
  }

  return 'trafikk:ai-0';
}

/**
 * Normaliserer alle Om-forslagsnøkler før lagring (trafikk, dekning, …).
 */
export function normalizeAboutSuggestionKeyForDb(
  raw: string,
  options: { source?: string; fallbackIndex?: number } = {},
): string {
  const source = options.source?.trim() ?? '';
  const fallbackIndex = options.fallbackIndex ?? 0;
  if (source === 'trafikk') {
    return sanitizeAboutSuggestionKey(raw, { fallbackIndex });
  }
  const sourceSlug = source.replace(/[^a-z0-9]+/g, '') || 'suggestion';
  return sanitizeAboutSuggestionKey(raw, {
    requiredPrefix: '',
    fallbackIndex,
    fallbackKey: `${sourceSlug}:gen-${fallbackIndex}`,
  });
}