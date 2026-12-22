const SHLINK_TIMEOUT_MS = 3000;

export type ShareShortenResult = {
  shortUrl: string;
  shortened: boolean;
};

export type ShlinkShortenConfig = {
  baseUrl: string;
  apiKey: string | null;
  configured: boolean;
};

type RawShortUrl = {
  shortUrl?: unknown;
  shortCode?: unknown;
};

function resolveShortUrlFromPayload(payload: RawShortUrl, baseUrl: string): string | null {
  if (typeof payload.shortUrl === 'string' && payload.shortUrl.trim()) {
    return payload.shortUrl.trim();
  }
  const code = typeof payload.shortCode === 'string' ? payload.shortCode.trim() : '';
  if (code) {
    return `${baseUrl.replace(/\/+$/, '')}/${encodeURIComponent(code)}`;
  }
  return null;
}

export async function shortenShareUrlWithConfig(
  longUrl: string,
  config: ShlinkShortenConfig,
  extraTags: string[] = [],
): Promise<ShareShortenResult> {
  const fallback: ShareShortenResult = { shortUrl: longUrl, shortened: false };
  if (!config.configured || !config.apiKey) {
    return fallback;
  }

  const tags = ['deling', 'bruker', ...extraTags]
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SHLINK_TIMEOUT_MS);

  try {
    const res = await fetch(`${config.baseUrl}/rest/v3/short-urls`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': config.apiKey,
      },
      body: JSON.stringify({
        longUrl,
        findIfExists: true,
        tags,
      }),
      signal: controller.signal,
      cache: 'no-store',
    });

    if (!res.ok) {
      return fallback;
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      return fallback;
    }

    const shortUrl = resolveShortUrlFromPayload(json as RawShortUrl, config.baseUrl);
    if (!shortUrl) {
      return fallback;
    }

    return { shortUrl, shortened: true };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}