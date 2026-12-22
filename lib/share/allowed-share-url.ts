const ALLOWED_HOSTS = new Set(['www.folkets-meninger.no', 'folkets-meninger.no']);

export type AllowedShareUrlResult =
  | { ok: true; normalized: string }
  | { ok: false; reason: string };

/** Strict allowlist for user-initiated share shortening (no open redirect / SSRF). */
export function validateAllowedShareUrl(raw: string): AllowedShareUrlResult {
  const input = raw.trim();
  if (!input) {
    return { ok: false, reason: 'URL mangler' };
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return { ok: false, reason: 'Ugyldig URL' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Kun https-lenker tillates' };
  }

  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, reason: 'Lenken må peke til folkets-meninger.no' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Ugyldig URL' };
  }

  const path = parsed.pathname || '/';
  if (!path.startsWith('/') || path.startsWith('//')) {
    return { ok: false, reason: 'Ugyldig sti' };
  }

  return { ok: true, normalized: parsed.toString() };
}