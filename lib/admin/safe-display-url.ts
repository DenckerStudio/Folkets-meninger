/**
 * Kun absolutte http(s)-URL-er — alt annet vises som ren tekst (ingen relative stier).
 */
export function adminSafeDisplayUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}