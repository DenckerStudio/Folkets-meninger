import {
  envelopeUpstreamUrl,
  firstEnvelopeHeaderLine,
  GLITCHTIP_TUNNEL_MAX_BYTES,
  readGlitchtipDsnFromEnv,
  validateEnvelopeHeaderLine,
} from '@/lib/glitchtip/dsn';

export type TunnelForwardResult =
  | { kind: 'noop'; status: 204 }
  | { kind: 'error'; status: 400 | 403 | 413 | 502 | 504; body?: string }
  | { kind: 'forwarded'; status: number };

export type TunnelDeps = {
  fetchImpl: typeof fetch;
  serverDsnRaw: string | undefined;
  timeoutMs: number;
};

function parseContentLength(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const trimmed = header.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export async function handleGlitchtipTunnelPost(
  request: Request,
  deps: TunnelDeps,
): Promise<TunnelForwardResult> {
  const serverDsn = readGlitchtipDsnFromEnv(deps.serverDsnRaw);
  if (!serverDsn) {
    return { kind: 'noop', status: 204 };
  }

  const contentLength = parseContentLength(request.headers.get('content-length'));
  if (contentLength !== null && contentLength > GLITCHTIP_TUNNEL_MAX_BYTES) {
    return { kind: 'error', status: 413 };
  }

  const rawBody = new Uint8Array(await request.arrayBuffer());
  if (rawBody.length === 0) {
    return { kind: 'error', status: 400 };
  }
  if (rawBody.length > GLITCHTIP_TUNNEL_MAX_BYTES) {
    return { kind: 'error', status: 413 };
  }

  const headerLine = firstEnvelopeHeaderLine(rawBody);
  if (headerLine === null) {
    return { kind: 'error', status: 400 };
  }

  const headerCheck = validateEnvelopeHeaderLine(headerLine, serverDsn);
  if (!headerCheck.ok) {
    return { kind: 'error', status: headerCheck.status };
  }

  const upstreamUrl = envelopeUpstreamUrl(serverDsn);

  try {
    const upstream = await deps.fetchImpl(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=UTF-8',
      },
      body: rawBody,
      signal: AbortSignal.timeout(deps.timeoutMs),
    });

    if (!upstream.ok) {
      return { kind: 'error', status: 502 };
    }

    return { kind: 'forwarded', status: upstream.status };
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return { kind: 'error', status: 504 };
    }
    return { kind: 'error', status: 502 };
  }
}