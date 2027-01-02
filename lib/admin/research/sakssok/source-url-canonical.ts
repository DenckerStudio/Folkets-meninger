/**
 * Normaliserer sakssøk-URL-er slik at samme dokument (f.eks. med/uten ?all=true) deduperes.
 */
export function canonicalSakssokSourceUrl(url: string): string {
  const raw = url.trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    parsed.hash = '';
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    parsed.searchParams.delete('all');
    if (parsed.searchParams.get('m') === '0') {
      parsed.searchParams.delete('m');
    }
    parsed.searchParams.sort();
    const qs = parsed.searchParams.toString();
    return `${parsed.origin}${parsed.pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return raw
      .toLowerCase()
      .replace(/\?all=true(&|$)/i, '?')
      .replace(/([?&])m=0(&|$)/gi, '$1')
      .replace(/[?&]$/, '');
  }
}

export function pickPreferredDuplicateHit<T extends { url: string; bodyText?: string; snippet?: string }>(
  existing: T,
  incoming: T,
): T {
  const len = (hit: T) => (hit.bodyText ?? hit.snippet ?? '').trim().length;
  if (len(incoming) > len(existing)) return incoming;
  if (len(incoming) === len(existing) && incoming.url.length < existing.url.length) return incoming;
  return existing;
}