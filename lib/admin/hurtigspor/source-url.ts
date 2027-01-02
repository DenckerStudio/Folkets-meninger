/** Fjerner sporing (utm_*) fra kilde-URL-er før lagring og bruk i tekst. */
export function stripTrackingParamsFromSourceUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const keys = [...parsed.searchParams.keys()].filter((key) =>
      key.toLowerCase().startsWith('utm_'),
    );
    for (const key of keys) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}