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

/**
 * Normaliserer AI-genererte forslagsnøkler til databasens CHECK-mønster.
 * Fallback `trafikk:ai-{index}` når resultatet fortsatt er ugyldig.
 */
export function sanitizeAboutSuggestionKey(
  raw: string,
  options: { fallbackIndex?: number; requiredPrefix?: string } = {},
): string {
  const requiredPrefix = options.requiredPrefix ?? DEFAULT_EDITORIAL_PREFIX;
  const fallbackIndex = options.fallbackIndex ?? 0;
  const fallback = `trafikk:ai-${fallbackIndex}`;

  let key = raw.trim().toLocaleLowerCase('nb');
  key = key
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a');
  key = key.replace(/[^a-z0-9:_-]+/g, '-');
  key = collapseSeparators(key);

  if (key && !key.startsWith(requiredPrefix)) {
    key = collapseSeparators(`${requiredPrefix}${key}`);
  }

  key = clipSuggestionKey(key);

  if (key.length >= 3 && ABOUT_SUGGESTION_KEY_RE.test(key)) {
    return key;
  }

  if (ABOUT_SUGGESTION_KEY_RE.test(fallback)) {
    return fallback;
  }

  return 'trafikk:ai-0';
}