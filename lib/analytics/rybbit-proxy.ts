import { trustedClientIp } from '@/lib/analytics/client-ip';

const RYBBIT_PROXY_TIMEOUT_MS = 8_000;

const PASSTHROUGH_RESPONSE_HEADERS = [
  'content-type',
  'cache-control',
  'etag',
  'last-modified',
] as const;

export function getRybbitLanBaseUrl(): string | null {
  const raw = process.env.RYBBIT_LAN_URL?.trim();
  if (!raw) {
    return null;
  }
  return raw.replace(/\/+$/, '');
}

export function buildRybbitUpstreamClientHeaders(request: Request): Headers {
  const headers = new Headers();
  const userAgent = request.headers.get('user-agent');
  if (userAgent) {
    headers.set('user-agent', userAgent);
  }

  const ip = trustedClientIp(request);
  if (ip !== 'unknown') {
    headers.set('x-forwarded-for', ip);
  }

  const cfConnectingIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfConnectingIp) {
    headers.set('cf-connecting-ip', cfConnectingIp);
  }

  const accept = request.headers.get('accept');
  if (accept) {
    headers.set('accept', accept);
  }

  const contentType = request.headers.get('content-type');
  if (contentType) {
    headers.set('content-type', contentType);
  }

  return headers;
}

function copyResponseHeaders(source: Headers): Headers {
  const headers = new Headers();
  for (const name of PASSTHROUGH_RESPONSE_HEADERS) {
    const value = source.get(name);
    if (value) {
      headers.set(name, value);
    }
  }
  return headers;
}

function isJavascriptAssetPath(upstreamPath: string): boolean {
  return upstreamPath.endsWith('.js') || upstreamPath.includes('/script.js') || upstreamPath.includes('/replay.js');
}

function degradedResponse(method: string, upstreamPath: string): Response {
  if (method === 'GET' && isJavascriptAssetPath(upstreamPath)) {
    return new Response('/* rybbit unavailable */', {
      status: 200,
      headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
    });
  }
  return new Response(null, { status: 204 });
}

/**
 * Proxies a request to the internal Rybbit instance (LAN). Never throws; failures return 204/empty JS.
 */
export async function proxyToRybbit(
  upstreamApiPath: string,
  request: Request,
): Promise<Response> {
  const base = getRybbitLanBaseUrl();
  const method = request.method.toUpperCase();
  if (!base) {
    return degradedResponse(method, upstreamApiPath);
  }

  const path = upstreamApiPath.startsWith('/') ? upstreamApiPath : `/${upstreamApiPath}`;
  const incoming = new URL(request.url);
  const targetUrl = new URL(`${base}${path}`);
  incoming.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), RYBBIT_PROXY_TIMEOUT_MS);

  const headers = buildRybbitUpstreamClientHeaders(request);

  try {
    const body =
      method === 'GET' || method === 'HEAD' ? undefined : await request.arrayBuffer();

    const upstream = await fetch(targetUrl.toString(), {
      method,
      headers,
      body,
      signal: controller.signal,
      cache: 'no-store',
    });

    if (method === 'GET' && isJavascriptAssetPath(path) && !upstream.ok) {
      return degradedResponse(method, path);
    }

    if (!upstream.ok) {
      return degradedResponse(method, path);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers: copyResponseHeaders(upstream.headers),
    });
  } catch {
    return degradedResponse(method, path);
  } finally {
    clearTimeout(timeout);
  }
}