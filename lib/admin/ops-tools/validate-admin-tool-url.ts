function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.endsWith('.local') || host.endsWith('.lan')) return true;
  if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map((part) => Number(part));
    if (a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)) {
      return true;
    }
    if (a === 169 && b === 254) return true;
    if (a === 0) return true;
  }
  return false;
}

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

/**
 * URL som kan vises i «Åpne»-lenker i admin-UI (nettleser).
 * Krever eksplisitt konfigurert adresse — ikke intern/LAN/host-only.
 */
export function validatePublicAdminBrowserUrl(raw: string | undefined | null): string | null {
  const validated = validateAdminToolUrl(raw);
  if (!validated) return null;
  try {
    const { hostname } = new URL(validated);
    if (isPrivateOrLocalHostname(hostname)) return null;
    return validated;
  } catch {
    return null;
  }
}