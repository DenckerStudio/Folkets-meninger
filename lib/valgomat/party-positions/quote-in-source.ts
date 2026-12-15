/** Normaliserer mellomrom og typografiske anførselstegn for sitatsjekk mot kildetekst. */
export function normalizeValgomatQuoteText(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201A\u201B`´]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F«»]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sitat må finnes ordrett i kildetekst etter normalisering. */
export function valgomatQuoteFoundInSourceText(sitat: string, kildetekst: string): boolean {
  const needle = normalizeValgomatQuoteText(sitat);
  if (!needle) return false;
  const haystack = normalizeValgomatQuoteText(kildetekst);
  return haystack.includes(needle);
}