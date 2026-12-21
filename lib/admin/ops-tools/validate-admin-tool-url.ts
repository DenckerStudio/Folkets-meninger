/**
 * Validerer admin-URL-er for innebygde driftsverktøy (server-only).
 * Samme protokollregel som Umami-panel: kun http/https.
 */
export function validateAdminToolUrl(raw: string | undefined | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}