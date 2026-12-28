import { lookup } from 'node:dns/promises';

const MAX_BYTES = 512_000;
const FETCH_TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 5;

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 0) return true;
  return false;
}

function isBlockedIpv6(address: string): boolean {
  const lower = address.trim().toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:')) return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
  if (lower.startsWith('::ffff:')) {
    const mapped = lower.replace('::ffff:', '');
    if (isPrivateIpv4(mapped)) return true;
  }
  return false;
}

function isBlockedIpAddress(address: string): boolean {
  if (address.includes(':')) return isBlockedIpv6(address);
  return isPrivateIpv4(address);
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
  if (url.port && url.port !== '443') {
    throw new Error('Kun standard HTTPS-port (443) er tillatt');
  }
  if (url.username || url.password) {
    throw new Error('URL med brukernavn/passord er ikke tillatt');
  }
  if (isBlockedHostname(url.hostname)) {
    throw new Error('Intern eller blokkert vert');
  }
  return url;
}

async function assertResolvablePublicHost(hostname: string): Promise<void> {
  if (isBlockedHostname(hostname)) {
    throw new Error('Intern eller blokkert vert');
  }
  const records = await lookup(hostname, { all: true, verbatim: true });
  if (records.length === 0) {
    throw new Error('DNS-oppslag ga ingen adresser');
  }
  for (const record of records) {
    if (isBlockedIpAddress(record.address)) {
      throw new Error('DNS peker på privat eller reservert adresse');
    }
  }
}

async function readResponseTextLimited(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new Error('Kildeteksten er for stor');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

export type SafeFetchTextResult =
  | { ok: true; text: string; finalUrl: string }
  | { ok: false; error: string };

export type SafeResolveUrlResult =
  | { ok: true; finalUrl: string }
  | { ok: false; error: string };

export async function safeResolveHttpsUrl(urlString: string): Promise<SafeResolveUrlResult> {
  try {
    let current = assertSafePublicHttpsUrl(urlString);
    let redirects = 0;
    for (;;) {
      await assertResolvablePublicHost(current.hostname);
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { Accept: 'text/html,application/xhtml+xml;q=0.8' },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          return { ok: false, error: `HTTP ${res.status} uten Location` };
        }
        if (redirects >= MAX_REDIRECTS) {
          return { ok: false, error: 'For mange omdirigeringer' };
        }
        redirects += 1;
        current = assertSafePublicHttpsUrl(new URL(location, current).toString());
        await res.body?.cancel();
        continue;
      }

      await res.body?.cancel();

      if (!res.ok) {
        return { ok: false, error: `HTTP ${res.status}` };
      }

      const finalUrl = res.url || current.toString();
      const finalParsed = assertSafePublicHttpsUrl(finalUrl);
      await assertResolvablePublicHost(finalParsed.hostname);
      return { ok: true, finalUrl: finalParsed.toString() };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: message };
  }
}

export async function safeFetchHttpsText(urlString: string): Promise<SafeFetchTextResult> {
  try {
    let current = assertSafePublicHttpsUrl(urlString);
    let redirects = 0;
    for (;;) {
      await assertResolvablePublicHost(current.hostname);
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8' },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          return { ok: false, error: `HTTP ${res.status} uten Location` };
        }
        if (redirects >= MAX_REDIRECTS) {
          return { ok: false, error: 'For mange omdirigeringer' };
        }
        redirects += 1;
        current = assertSafePublicHttpsUrl(new URL(location, current).toString());
        continue;
      }

      if (!res.ok) {
        return { ok: false, error: `HTTP ${res.status}` };
      }

      const finalUrl = res.url || current.toString();
      const finalParsed = assertSafePublicHttpsUrl(finalUrl);
      await assertResolvablePublicHost(finalParsed.hostname);
      const text = await readResponseTextLimited(res);
      return { ok: true, text, finalUrl: finalParsed.toString() };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: message };
  }
}