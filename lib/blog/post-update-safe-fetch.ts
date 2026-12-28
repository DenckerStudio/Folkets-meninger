const MAX_BYTES = 512_000;
const FETCH_TIMEOUT_MS = 20_000;

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 0) return true;
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host === '0.0.0.0') return true;
  if (host.startsWith('127.')) return true;
  if (host === '::1' || host === '[::1]') return true;
  if (host.endsWith('.internal') || host.endsWith('.local')) return true;
  if (isPrivateIpv4(host)) return true;
  return false;
}

export function assertSafePublicHttpsUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error('Ugyldig URL');
  }
  if (url.protocol !== 'https:') {
    throw new Error('Kun https-URLer tillates for ekstern henting');
  }
  if (url.username || url.password) {
    throw new Error('URL med brukernavn/passord er ikke tillatt');
  }
  if (isBlockedHostname(url.hostname)) {
    throw new Error('Intern eller blokkert vert');
  }
  return url;
}

export type SafeFetchTextResult =
  | { ok: true; text: string; finalUrl: string }
  | { ok: false; error: string };

export async function safeFetchHttpsText(urlString: string): Promise<SafeFetchTextResult> {
  try {
    const url = assertSafePublicHttpsUrl(urlString);
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8' },
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const finalUrl = res.url || url.toString();
    try {
      assertSafePublicHttpsUrl(finalUrl);
    } catch {
      return { ok: false, error: 'Omdirigering til ugyldig vert' };
    }
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > MAX_BYTES) {
      return { ok: false, error: 'Kildeteksten er for stor' };
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    return { ok: true, text, finalUrl };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: message };
  }
}