import { PUBLIC_APP_URL } from '@/lib/routes';

const NOT_FOUND_MARKERS = [
  'artikkel ikke funnet',
  'ikke funnet',
  'siden finnes ikke',
  'page not found',
] as const;

function isPublicAppHost(url: URL): boolean {
  try {
    const pub = new URL(PUBLIC_APP_URL);
    return url.hostname === pub.hostname;
  } catch {
    return url.hostname === 'www.folkets-meninger.no';
  }
}

/** Sjekker at lenken svarer og ikke er en tydelig 404/«Artikkel ikke funnet»-side. */
export async function verifySomeLinkShowsArticle(
  linkUrl: string,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<{ ok: boolean; detail?: string }> {
  const trimmed = linkUrl.trim();
  if (!trimmed) {
    return { ok: false, detail: 'Mangler lenke.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, detail: 'Ugyldig lenke-URL.' };
  }
  if (!/^https?:$/i.test(parsed.protocol)) {
    return { ok: false, detail: 'Lenken må være http(s).' };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 8_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(trimmed, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/json' },
    });
    clearTimeout(timer);

    if (res.status === 404) {
      return { ok: false, detail: 'HTTP 404.' };
    }
    if (!res.ok && res.status >= 400) {
      return { ok: false, detail: `HTTP ${res.status}.` };
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('text/html') && !contentType.includes('json')) {
      return { ok: true };
    }

    const snippet = (await res.text()).slice(0, 12_000).toLowerCase();
    for (const marker of NOT_FOUND_MARKERS) {
      if (snippet.includes(marker)) {
        return { ok: false, detail: `Siden inneholder «${marker}».` };
      }
    }

    if (isPublicAppHost(parsed) && parsed.pathname.startsWith('/dashboard/')) {
      return { ok: false, detail: 'Lenken peker til intern dashboard-side.' };
    }

    return { ok: true };
  } catch (error) {
    clearTimeout(timer);
    const message = error instanceof Error ? error.message : 'nettverksfeil';
    return { ok: false, detail: message };
  }
}