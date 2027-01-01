import type { StortingetSakDetail } from '@/lib/stortinget';
import type { SakDocumentRef } from '@/lib/stortinget-documents';
import { stortingetUrl } from '@/lib/stortinget-utils';
import { htmlToPlainText } from '@/lib/html-document';

const OFFICIAL_HOSTS = new Set(['data.stortinget.no', 'www.stortinget.no', 'stortinget.no', 'www.regjeringen.no', 'regjeringen.no']);
const MAX_REDIRECTS = 3;
const MAX_HTML_BYTES = 2_000_000;
const MAX_JSON_BYTES = 512_000;
const TIMEOUT_MS = 12_000;

/** Official references in the case export sometimes still have a legacy http URL. */
export function officialSourceUrl(raw: string, allowLegacyHttp = false): URL | null {
  try {
    const url = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    if (!OFFICIAL_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password || url.port) return null;
    if (allowLegacyHttp && url.protocol === 'http:') url.protocol = 'https:';
    if (url.protocol !== 'https:') return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

/** No caller-supplied URLs are followed outside the official allowlist. */
export async function readOfficialSource(
  raw: string,
  kind: 'json' | 'html',
  fetcher: typeof fetch = fetch,
): Promise<{ text: string; finalUrl: string } | null> {
  let url = officialSourceUrl(raw, true);
  const maxBytes = kind === 'json' ? MAX_JSON_BYTES : MAX_HTML_BYTES;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    for (let i = 0; url && i <= MAX_REDIRECTS; i++) {
      const response = await fetcher(url, {
        redirect: 'manual', cache: 'no-store', signal,
        headers: { Accept: kind === 'json' ? 'application/json' : 'text/html,application/xhtml+xml' },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        url = location ? officialSourceUrl(new URL(location, url).toString()) : null;
        continue;
      }
      const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if (!response.ok || (kind === 'json'
        ? contentType !== 'application/json' : contentType !== 'text/html' && contentType !== 'application/xhtml+xml')) {
        await response.body?.cancel();
        return null;
      }
      const length = Number(response.headers.get('content-length') ?? 0);
      if (length > maxBytes) {
        await response.body?.cancel();
        return null;
      }
      const reader = response.body?.getReader();
      if (!reader) return null;
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) {
          await reader.cancel();
          return null;
        }
        chunks.push(value);
      }
      const text = new TextDecoder().decode(Buffer.concat(chunks));
      return { text, finalUrl: url.toString() };
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchPendingCaseDetail(id: string, fetcher: typeof fetch = fetch): Promise<StortingetSakDetail | null> {
  if (!/^\d{1,12}$/.test(id)) return null;
  const loaded = await readOfficialSource(stortingetUrl('/eksport/sak', { sakid: id, format: 'json' }), 'json', fetcher);
  if (!loaded) return null;
  try {
    const json: unknown = JSON.parse(loaded.text);
    return json && typeof json === 'object' && !Array.isArray(json) ? json as StortingetSakDetail : null;
  } catch {
    return null;
  }
}

export type PendingPrimaryDocument = {
  text: string;
  url: string;
  fetchedUrl: string;
};

export async function fetchPendingPrimaryDocument(
  doc: SakDocumentRef,
  fetcher: typeof fetch = fetch,
): Promise<PendingPrimaryDocument | null> {
  const citation = doc.sourceUrl ? officialSourceUrl(doc.sourceUrl, true) : null;
  const exportUrl = doc.exportId && /^[a-z0-9][a-z0-9-]{1,150}$/i.test(doc.exportId)
    ? stortingetUrl('/eksport/publikasjon', { publikasjonid: doc.exportId, format: 'html' })
    : null;
  // Prefer Stortinget's direct publication export; the reference itself is the fallback.
  const loaded = exportUrl ? await readOfficialSource(exportUrl, 'html', fetcher) : null;
  const result = loaded ?? (citation ? await readOfficialSource(citation.toString(), 'html', fetcher) : null);
  if (!result) return null;

  const html = result.text
    .replace(/<(script|style|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const content = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  const text = htmlToPlainText(content);
  if (!text.trim()) return null;
  return { text, url: (loaded ? citation?.toString() : result.finalUrl) ?? result.finalUrl, fetchedUrl: result.finalUrl };
}
