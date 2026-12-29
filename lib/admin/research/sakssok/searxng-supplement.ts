import { hostnameFromUrl } from '@/lib/sources/blocklist';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';

const AGENCY_DOMAIN_HINTS = [
  'regjeringen.no',
  'vegvesen.no',
  'svv.no',
  'politiet.no',
  'helsedirektoratet.no',
  'bufdir.no',
  'landbruksdirektoratet.no',
  'konkurransetilsynet.no',
  'forbrukerradet.no',
  'sikt.no',
  'dirnat.no',
  'miljodirektoratet.no',
  'helsedepartementet.no',
  'stortinget.no',
] as const;

function readSearxngSearchUrl(): string | null {
  const raw =
    process.env.SAKSSOK_SEARXNG_URL?.trim() ||
    process.env.WEB_SEARCH_URL?.trim() ||
    process.env.SEARXNG_BASE_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return raw.replace(/\/$/, '');
  } catch {
    return null;
  }
}

function domainAllowed(hostname: string): boolean {
  const host = hostname.replace(/^www\./, '').toLowerCase();
  return AGENCY_DOMAIN_HINTS.some(
    (d) => host === d || host.endsWith(`.${d}`) || host.endsWith(d),
  );
}

export function isSearxngSupplementEnabled(): boolean {
  return readSearxngSearchUrl() !== null;
}

export async function searchAgencyPagesViaSearxng(
  query: string,
  options: { limit?: number; fetchImpl?: typeof fetch } = {},
): Promise<SakssokSourceHit[]> {
  const base = readSearxngSearchUrl();
  if (!base) return [];
  const q = query.trim();
  if (!q) return [];
  const limit = options.limit ?? 6;
  const fetchImpl = options.fetchImpl ?? fetch;
  const url = new URL('/search', base);
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'json');
  url.searchParams.set('language', 'nb-NO');
  url.searchParams.set('categories', 'general');

  try {
    const res = await fetchImpl(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: unknown[] };
    const results = Array.isArray(json.results) ? json.results : [];
    const hits: SakssokSourceHit[] = [];
    for (const item of results) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const title = typeof row.title === 'string' ? row.title.trim() : '';
      const link = typeof row.url === 'string' ? row.url.trim() : '';
      if (!title || !link) continue;
      const domain = hostnameFromUrl(link) ?? '';
      if (!domainAllowed(domain)) continue;
      const snippet =
        (typeof row.content === 'string' && row.content.trim()) ||
        (typeof row.snippet === 'string' && row.snippet.trim()) ||
        '';
      hits.push({
        id: `web:${link}`,
        title,
        url: link,
        domain,
        snippet: snippet.slice(0, 320),
        publishedAt: null,
        sourceType: domain.includes('regjeringen.no') ? 'regjeringen' : 'web',
      });
      if (hits.length >= limit) break;
    }
    return hits;
  } catch {
    return [];
  }
}