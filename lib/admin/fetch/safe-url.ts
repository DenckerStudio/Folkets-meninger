import ipaddr from 'ipaddr.js';

const BLOCKED_HOST_SUFFIXES = ['.local', '.localhost', '.internal'] as const;

export type SafeUrlCheckResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

function isPrivateOrReservedIp(hostname: string): boolean {
  if (hostname.includes(':')) {
    try {
      const parsed = ipaddr.parse(hostname);
      const range = parsed.range();
      return range !== 'unicast';
    } catch {
      return true;
    }
  }
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return false;
  try {
    const parsed = ipaddr.parse(hostname);
    const range = parsed.range();
    return range !== 'unicast';
  } catch {
    return true;
  }
}

export function assertSafeFetchUrl(raw: string): SafeUrlCheckResult {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: 'Ugyldig URL' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, reason: 'Kun http/https er tillatt' };
  }
  const host = url.hostname.toLowerCase();
  if (!host || host === 'localhost') {
    return { ok: false, reason: 'Lokal vert er ikke tillatt' };
  }
  for (const suffix of BLOCKED_HOST_SUFFIXES) {
    if (host.endsWith(suffix)) {
      return { ok: false, reason: 'Intern vert er ikke tillatt' };
    }
  }
  if (isPrivateOrReservedIp(host)) {
    return { ok: false, reason: 'Privat IP er ikke tillatt' };
  }
  return { ok: true, url };
}