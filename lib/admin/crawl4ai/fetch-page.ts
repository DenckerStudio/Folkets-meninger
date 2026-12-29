import { assertSafeFetchUrl } from '@/lib/admin/fetch/safe-url';

export type CrawledPage = {
  url: string;
  title: string;
  text: string;
  unreadable: boolean;
  note?: string;
};

function readCrawl4aiBaseUrl(): string | null {
  const raw = process.env.CRAWL4AI_INTERNAL_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return raw.replace(/\/$/, '');
  } catch {
    return null;
  }
}

export async function fetchPageText(
  pageUrl: string,
  options: { timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<CrawledPage> {
  const safe = assertSafeFetchUrl(pageUrl);
  if (!safe.ok) {
    return {
      url: pageUrl,
      title: '',
      text: '',
      unreadable: true,
      note: safe.reason,
    };
  }

  const base = readCrawl4aiBaseUrl();
  const timeoutMs = options.timeoutMs ?? 20_000;
  const fetchImpl = options.fetchImpl ?? fetch;

  if (base) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${base}/crawl`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          urls: [safe.url.toString()],
          crawler_config: { word_count_threshold: 12, only_text: true },
        }),
        signal: controller.signal,
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as { results?: unknown[] };
        const row = Array.isArray(json.results) ? json.results[0] : null;
        if (row && typeof row === 'object') {
          const record = row as Record<string, unknown>;
          const markdown =
            (typeof record.markdown === 'string' && record.markdown) ||
            (typeof record.cleaned_html === 'string' && record.cleaned_html) ||
            (typeof record.html === 'string' && record.html) ||
            '';
          const title =
            (typeof record.metadata === 'object' &&
              record.metadata &&
              typeof (record.metadata as Record<string, unknown>).title === 'string' &&
              String((record.metadata as Record<string, unknown>).title)) ||
            '';
          const text = stripHtml(markdown).slice(0, 80_000);
          if (text.trim()) {
            return { url: pageUrl, title: title.trim(), text, unreadable: false };
          }
        }
      }
    } catch {
      // fall through to direct fetch
    } finally {
      clearTimeout(timer);
    }
  }

  return fetchPageTextDirect(safe.url.toString(), { timeoutMs, fetchImpl });
}

async function fetchPageTextDirect(
  pageUrl: string,
  options: { timeoutMs: number; fetchImpl: typeof fetch },
): Promise<CrawledPage> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    const res = await options.fetchImpl(pageUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/xhtml+xml' },
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        url: pageUrl,
        title: '',
        text: '',
        unreadable: true,
        note: `HTTP ${res.status}`,
      };
    }
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch?.[1]?.trim() ?? '';
    const text = stripHtml(html).slice(0, 80_000);
    if (!text.trim()) {
      return {
        url: pageUrl,
        title,
        text: '',
        unreadable: true,
        note: 'Tom eller utilgjengelig tekst (mulig betalingsmur)',
      };
    }
    return { url: pageUrl, title, text, unreadable: false };
  } catch {
    return {
      url: pageUrl,
      title: '',
      text: '',
      unreadable: true,
      note: 'Kunne ikke hente siden',
    };
  } finally {
    clearTimeout(timer);
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}