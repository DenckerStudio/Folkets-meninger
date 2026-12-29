import { assertSafeFetchUrl } from '@/lib/admin/fetch/safe-url';

const MAX_REDIRECTS = 5;

export async function safeFetch(
  rawUrl: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const timeoutMs = init.timeoutMs ?? 20_000;
  let currentUrl = rawUrl.trim();
  let redirects = 0;

  while (redirects <= MAX_REDIRECTS) {
    const safe = await assertSafeFetchUrl(currentUrl);
    if (!safe.ok) {
      throw new Error(safe.reason);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(safe.url.toString(), {
        ...init,
        signal: controller.signal,
        redirect: 'manual',
        cache: 'no-store',
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) throw new Error('Redirect uten Location-header');
        currentUrl = new URL(location, safe.url).toString();
        redirects += 1;
        continue;
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('For mange redirects');
}