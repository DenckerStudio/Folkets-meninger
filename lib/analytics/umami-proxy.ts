const UMAMI_PROXY_TIMEOUT_MS = 8_000;

const PASSTHROUGH_RESPONSE_HEADERS = [
  'content-type',
  'cache-control',
  'etag',
  'last-modified',
] as const;

export function getUmamiInternalBaseUrl(): string | null {
  const raw = process.env.UMAMI_INTERNAL_URL?.trim();
  if (!raw) {
    return null;
  }
  return raw.replace(/\/+$/, '');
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

/**
 * Proxies a request to the internal Umami instance. Never throws; failures return 204/empty.
 */
export async function proxyToUmami(
  umamiPath: string,
  init: RequestInit,
): Promise<Response> {
  const base = getUmamiInternalBaseUrl();
  if (!base) {
    return new Response(null, { status: 204 });
  }

  const path = umamiPath.startsWith('/') ? umamiPath : `/${umamiPath}`;
  const targetUrl = `${base}${path}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UMAMI_PROXY_TIMEOUT_MS);

  try {
    const upstream = await fetch(targetUrl, {
      ...init,
      signal: controller.signal,
    });

    if (path.endsWith('/script.js') && !upstream.ok) {
      return new Response('/* umami unavailable */', {
        status: 200,
        headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
      });
    }

    if (!upstream.ok) {
      return new Response(null, { status: 204 });
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers: copyResponseHeaders(upstream.headers),
    });
  } catch {
    if (path.endsWith('/script.js')) {
      return new Response('/* umami unavailable */', {
        status: 200,
        headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
      });
    }
    return new Response(null, { status: 204 });
  } finally {
    clearTimeout(timeout);
  }
}