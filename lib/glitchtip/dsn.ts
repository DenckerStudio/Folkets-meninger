export const GLITCHTIP_TUNNEL_MAX_BYTES = 262_144;

export type ParsedGlitchtipDsn = {
  protocol: string;
  host: string;
  publicKey: string;
  projectId: string;
};

/** Trimmed non-empty DSN from env, or null when unset/invalid. */
export function readGlitchtipDsnFromEnv(raw: string | undefined): ParsedGlitchtipDsn | null {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return null;
  }
  return parseGlitchtipDsn(trimmed);
}

export function parseGlitchtipDsn(raw: string): ParsedGlitchtipDsn | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  const publicKey = decodeURIComponent(url.username);
  if (!publicKey) {
    return null;
  }

  const projectId = url.pathname.replace(/^\//, '').replace(/\/$/, '');
  if (!projectId || !/^\d+$/.test(projectId)) {
    return null;
  }

  if (!url.host) {
    return null;
  }

  return {
    protocol: url.protocol,
    host: url.host,
    publicKey,
    projectId,
  };
}

export function envelopeUpstreamUrl(dsn: ParsedGlitchtipDsn): string {
  return `${dsn.protocol}//${dsn.host}/api/${dsn.projectId}/envelope/`;
}

export type EnvelopeHeaderCheck =
  | { ok: true; envelopeDsn: ParsedGlitchtipDsn }
  | { ok: false; status: 400 | 403 };

/**
 * Validates the first line (JSON header) of a Sentry envelope against the server DSN.
 */
export function validateEnvelopeHeaderLine(
  headerLine: string,
  serverDsn: ParsedGlitchtipDsn,
): EnvelopeHeaderCheck {
  const trimmed = headerLine.trim();
  if (!trimmed) {
    return { ok: false, status: 400 };
  }

  let parsed: { dsn?: string };
  try {
    parsed = JSON.parse(trimmed) as { dsn?: string };
  } catch {
    return { ok: false, status: 400 };
  }

  const dsnRaw = parsed.dsn;
  if (typeof dsnRaw !== 'string' || !dsnRaw.trim()) {
    return { ok: false, status: 400 };
  }

  const envelopeDsn = parseGlitchtipDsn(dsnRaw.trim());
  if (!envelopeDsn) {
    return { ok: false, status: 400 };
  }

  if (
    envelopeDsn.projectId !== serverDsn.projectId ||
    envelopeDsn.publicKey !== serverDsn.publicKey
  ) {
    return { ok: false, status: 403 };
  }

  return { ok: true, envelopeDsn };
}

export function firstEnvelopeHeaderLine(body: Uint8Array): string | null {
  if (body.length === 0) {
    return null;
  }
  const newlineIndex = body.indexOf(0x0a);
  if (newlineIndex === 0) {
    return null;
  }
  const end = newlineIndex === -1 ? body.length : newlineIndex;
  return new TextDecoder('utf-8', { fatal: false }).decode(body.subarray(0, end));
}