const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/** Only http(s) URLs for print PDF links — blocks javascript:, data:, file:, etc. */
export function isSafePrintUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function safePrintHref(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed || !isSafePrintUrl(trimmed)) return null;
  return trimmed;
}