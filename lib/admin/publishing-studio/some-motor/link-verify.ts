import { PUBLIC_APP_URL } from '@/lib/routes';

const NOT_FOUND_MARKERS = [
  'artikkel ikke funnet',
  'ikke funnet',
  'siden finnes ikke',
  'page not found',
] as const;

function isFmAdminHost(hostname: string): boolean {
  return /admin\.|fm-admin/i.test(hostname);
}

export type SomeLinkVerifyResult = {
  ok: boolean;
  detail?: string;
  finalUrl?: string;
};

/** Sjekker at lenken (inkl. videresendinger) viser en artikkel, ikke en 404-side. */
export async function verifySomeLinkShowsArticle(
  linkUrl: string,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<SomeLinkVerifyResult> {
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
  const timeoutMs = options.timeoutMs ?? 10_000;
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

    const finalUrl = res.url || trimmed;

    if (res.status === 404) {
      return { ok: false, detail: 'HTTP 404.', finalUrl };
    }
    if (!res.ok && res.status >= 400) {
      return { ok: false, detail: `HTTP ${res.status}.`, finalUrl };
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('text/html') && !contentType.includes('json')) {
      return { ok: true, finalUrl };
    }

    const snippet = (await res.text()).slice(0, 14_000).toLowerCase();
    for (const marker of NOT_FOUND_MARKERS) {
      if (snippet.includes(marker)) {
        return { ok: false, detail: `Siden inneholder «${marker}».`, finalUrl };
      }
    }

    try {
      const finalHost = new URL(finalUrl).hostname;
      if (isFmAdminHost(finalHost)) {
        return { ok: false, detail: 'Lenken peker til fm-admin.', finalUrl };
      }
    } catch {
      // ignore
    }

    void PUBLIC_APP_URL;
    return { ok: true, finalUrl };
  } catch (error) {
    clearTimeout(timer);
    const message = error instanceof Error ? error.message : 'nettverksfeil';
    return { ok: false, detail: message };
  }
}