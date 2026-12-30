import { lookup } from 'node:dns/promises';
import type { LookupOptions } from 'node:dns';
import ipaddr from 'ipaddr.js';

export type SafeFetchDnsLookup = (
  hostname: string,
  options: LookupOptions & { all: true; verbatim?: boolean },
) => Promise<Array<{ address: string; family: number }>>;

let dnsLookupImpl: SafeFetchDnsLookup = lookup;

const BLOCKED_HOST_SUFFIXES = ['.local', '.localhost', '.internal'] as const;

export type SafeUrlCheckResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

function hostForUrlConstructor(hostname: string): string {
  const trimmed = hostname.trim();
  if (trimmed.includes(':') && !trimmed.startsWith('[')) {
    return `[${trimmed}]`;
  }
  return trimmed;
}

/** Kun for enhetstester. */
export function setSafeFetchDnsLookupForTests(impl: SafeFetchDnsLookup | null): void {
  dnsLookupImpl = impl ?? lookup;
}

function isPrivateOrReservedIp(hostname: string): boolean {
  const normalized = hostname.replace(/^\[/, '').replace(/\]$/, '').trim();
  if (!ipaddr.isValid(normalized)) {
    return false;
  }
  try {
    const parsed = ipaddr.parse(normalized);
    if (parsed.kind() === 'ipv6') {
      const v6 = parsed as ipaddr.IPv6;
      if (v6.isIPv4MappedAddress()) {
        const v4 = v6.toIPv4Address();
        return v4.range() !== 'unicast';
      }
    }
    const range = parsed.range();
    return range !== 'unicast';
  } catch {
    return false;
  }
}

export function isBlockedHostname(host: string): boolean {
  const normalized = host.toLowerCase();
  if (!normalized || normalized === 'localhost') return true;
  for (const suffix of BLOCKED_HOST_SUFFIXES) {
    if (normalized.endsWith(suffix)) return true;
  }
  return false;
}

export function assertSafeResolvedHost(hostname: string): SafeUrlCheckResult {
  const bare = hostname.replace(/^\[/, '').replace(/\]$/, '').trim();
  if (isBlockedHostname(bare)) {
    return { ok: false, reason: 'Vert er ikke tillatt' };
  }
  if (isPrivateOrReservedIp(bare)) {
    return { ok: false, reason: 'Privat IP er ikke tillatt' };
  }
  try {
    return { ok: true, url: new URL(`https://${hostForUrlConstructor(bare)}/`) };
  } catch {
    return { ok: false, reason: 'Ugyldig vert' };
  }
}

export async function resolveHostForSafeFetch(hostname: string): Promise<SafeUrlCheckResult> {
  const bare = hostname.replace(/^\[/, '').replace(/\]$/, '').trim();
  const literal = assertSafeResolvedHost(bare);
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(bare) || bare.includes(':')) {
    return literal;
  }
  if (!literal.ok) return literal;
  try {
    const records = await dnsLookupImpl(bare, { all: true, verbatim: true });
    for (const record of records) {
      const check = assertSafeResolvedHost(record.address);
      if (!check.ok) return check;
    }
    return literal;
  } catch {
    return { ok: false, reason: 'DNS-oppslag feilet' };
  }
}

export async function assertSafeFetchUrl(raw: string): Promise<SafeUrlCheckResult> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: 'Ugyldig URL' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { ok: false, reason: 'Kun http/https er tillatt' };
  }
  const hostCheck = await resolveHostForSafeFetch(url.hostname);
  if (!hostCheck.ok) return hostCheck;
  return { ok: true, url };
}