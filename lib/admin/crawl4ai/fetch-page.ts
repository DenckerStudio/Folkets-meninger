import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import { assertSafeFetchUrl } from '@/lib/admin/fetch/safe-url';
import { safeFetch } from '@/lib/admin/fetch/safe-fetch';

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

function crawl4aiAuthHeaders(): Record<string, string> {
  const token = process.env.CRAWL4AI_API_TOKEN?.trim();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

export async function fetchPageText(
  pageUrl: string,
  options: { timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<CrawledPage> {
  const safe = await assertSafeFetchUrl(pageUrl);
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
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...crawl4aiAuthHeaders(),
        },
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
          const markdown = extractCrawlMarkdown(record);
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

  return fetchPageTextDirect(safe.url.toString(), { timeoutMs });
}

async function fetchPageTextDirect(
  pageUrl: string,
  options: { timeoutMs: number },
): Promise<CrawledPage> {
  try {
    const res = await safeFetch(pageUrl, {
      method: 'GET',
      timeoutMs: options.timeoutMs,
      headers: { Accept: 'text/html,application/xhtml+xml' },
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
  } catch (error) {
    const note = error instanceof Error ? error.message : 'Kunne ikke hente siden';
    return {
      url: pageUrl,
      title: '',
      text: '',
      unreadable: true,
      note,
    };
  }
}

function extractCrawlMarkdown(record: Record<string, unknown>): string {
  const markdownField = record.markdown;
  if (typeof markdownField === 'string' && markdownField.trim()) return markdownField;
  if (markdownField && typeof markdownField === 'object') {
    const nested = markdownField as Record<string, unknown>;
    for (const key of ['fit_markdown', 'raw_markdown', 'markdown_with_citations']) {
      const val = nested[key];
      if (typeof val === 'string' && val.trim()) return val;
    }
  }
  if (typeof record.cleaned_text === 'string' && record.cleaned_text.trim()) {
    return record.cleaned_text;
  }
  if (typeof record.extracted_content === 'string' && record.extracted_content.trim()) {
    return record.extracted_content;
  }
  if (typeof record.cleaned_html === 'string') return record.cleaned_html;
  if (typeof record.html === 'string') return record.html;
  return '';
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}