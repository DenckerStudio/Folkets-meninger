const MONTH =
  '(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)';

/** Normaliser «1.januar» / «1.januar 2027» til «1. januar» / «1. januar 2027». */
const NB_DAY_MONTH_COMPACT_RE = new RegExp(
  `\\b(\\d{1,2})\\.(?!\\s)(?!(?:\\d))((${MONTH}))`,
  'gi',
);

export function normalizeNbDateSpacing(text: string): string {
  return text.replace(NB_DAY_MONTH_COMPACT_RE, '$1. $2');
}

/** Setningsstart: første bokstav etter eventuell ledende sitattegn/dato-marker. */
export function capitalizeSentenceStart(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  if (/^\d{1,2}\.\s*(?:januar|februar|mars|april|mai|juni|juli|august|september|oktober|november|desember)\b/i.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/^([^A-ZÆØÅa-zæøå]*)([\s\S])/);
  if (!match) return trimmed;
  const prefix = match[1] ?? '';
  const first = match[2] ?? '';
  if (!/[a-zæøå]/.test(first)) {
    return trimmed;
  }
  return `${prefix}${first.toUpperCase()}${trimmed.slice(prefix.length + 1)}`;
}

export function formatBlogSentence(rawFromSource: string): string {
  return capitalizeSentenceStart(normalizeNbDateSpacing(rawFromSource.trim()));
}

/** For ordrett-sjekk: én kanonisk form av datoer og mellomrom. */
export function normalizeTextForVerbatimMatch(text: string): string {
  return normalizeNbDateSpacing(text).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function sourceContainsPhrase(sourceText: string, phrase: string): boolean {
  return normalizeTextForVerbatimMatch(sourceText).includes(
    normalizeTextForVerbatimMatch(phrase),
  );
}