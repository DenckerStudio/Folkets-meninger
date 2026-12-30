import { fetchPageText, type CrawledPage } from '@/lib/admin/crawl4ai/fetch-page';
import { assertSafeFetchUrl } from '@/lib/admin/fetch/safe-url';
import { safeFetch } from '@/lib/admin/fetch/safe-fetch';
import { parseExternalArticleHtml } from '@/lib/blog/post-update-html-article';
import { decodeHtmlEntities } from '@/lib/blog/post-update-document-ref';
import { extractIsoDateFromNorwegianDocumentText } from '@/lib/admin/research/sakssok/document-date';
import {
  isStortingetReferatPublication,
  prepareStortingetReferatSourceText,
} from '@/lib/admin/research/sakssok/stortinget-referat';
import { exportIdFromPublicationUrl } from '@/lib/stortinget-publication-url';
import { fetchPublikasjonHtml } from '@/lib/stortinget-publikasjon';
import { presentSourceHit } from '@/lib/admin/research/sakssok/source-hit-presentation';
import type { SakssokSourceHit } from '@/lib/admin/research/sakssok/source-hit';
import type { SakssokSourceFetchDiagnostic } from '@/lib/admin/research/sakssok/schema';

export type { SakssokSourceFetchDiagnostic };

const STORTINGET_PUBLICATION_PATH =
  /stortinget\.no\/no\/Saker-og-publikasjoner\/Publikasjoner\//i;

const PDF_URL = /\.pdf(?:$|[?#])/i;

export function stortingetPublicationHasSubstance(text: string): boolean {
  const norm = decodeHtmlEntities(text).toLowerCase();
  if (norm.includes('stortinget ber regjeringen')) return true;
  if (norm.includes('komiteens merknader') && /\bflertallet\b/.test(norm)) return true;
  if (
    norm.includes('forslag fra mindretall') &&
    (/\bforslag\s+1\b/.test(norm) || /\bflertallet\b/.test(norm))
  ) {
    return true;
  }
  if (norm.includes('bakgrunn') && /\bforslag\b/.test(norm) && norm.length > 1_200) return true;
  return false;
}

function publicationAllOnOnePageUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.searchParams.get('all') === 'true') return url;
    u.searchParams.set('all', 'true');
    return u.toString();
  } catch {
    return url.includes('?') ? `${url}&all=true` : `${url}?all=true`;
  }
}

function mergeReadablePage(
  hit: SakssokSourceHit,
  page: CrawledPage,
  strategy: string,
): { text: string; unreadable: boolean; note?: string; strategy: string } {
  const snippet = hit.snippet?.trim() ?? '';
  const primary = page.text?.trim() ?? '';
  if (page.unreadable || !primary) {
    if (snippet.length >= 200) {
      return {
        text: snippet,
        unreadable: false,
        note: page.note ? `henting feilet (${page.note}); bruker søkeutdrag` : 'henting feilet; bruker søkeutdrag',
        strategy: `${strategy}+snippet_fallback`,
      };
    }
    return { text: snippet || primary, unreadable: true, note: page.note, strategy };
  }
  if (
    hit.domain === 'stortinget.no' &&
    !stortingetPublicationHasSubstance(primary) &&
    snippet.length >= 180 &&
    stortingetPublicationHasSubstance(snippet)
  ) {
    return {
      text: snippet.length > primary.length ? snippet : primary,
      unreadable: false,
      note: 'sidetekst manglet merknader; beholdt søkeutdrag',
      strategy: `${strategy}+snippet_substance`,
    };
  }
  return { text: primary, unreadable: false, strategy };
}

function applyReferatDebateSlice(
  url: string,
  base: {
    text: string;
    unreadable: boolean;
    note?: string;
    strategy: string;
    documentDate?: string | null;
  },
): typeof base {
  if (!isStortingetReferatPublication(url, base.text)) return base;
  const prep = prepareStortingetReferatSourceText(url, base.text);
  return {
    ...base,
    text: prep.text,
    unreadable: base.unreadable || prep.unreadable,
    note: prep.note ?? base.note,
    strategy: prep.unreadable ? 'stortinget_referat_debate' : `${base.strategy}+referat_debate`,
  };
}

async function fetchStortingetPublicationText(
  url: string,
  hit: SakssokSourceHit,
): Promise<{
  text: string;
  unreadable: boolean;
  note?: string;
  strategy: string;
  documentDate?: string | null;
}> {
  const exportId = exportIdFromPublicationUrl(url);
  if (exportId) {
    const pub = await fetchPublikasjonHtml(exportId);
    if (pub?.plainText?.trim()) {
      const documentDate = pub.documentDate ?? null;
      return applyReferatDebateSlice(url, {
        text: pub.plainText.slice(0, 80_000),
        unreadable: false,
        strategy: 'stortinget_api_html',
        documentDate,
      });
    }
  }

  const allUrl = publicationAllOnOnePageUrl(url);
  const allPage = await fetchPageText(allUrl);
  const mergedAll = mergeReadablePage(hit, allPage, 'stortinget_all=true');
  if (!mergedAll.unreadable && stortingetPublicationHasSubstance(mergedAll.text)) {
    return applyReferatDebateSlice(url, { ...mergedAll, documentDate: null });
  }

  if (allUrl !== url) {
    const defaultPage = await fetchPageText(url);
    const mergedDefault = mergeReadablePage(hit, defaultPage, 'stortinget_default');
    if (!mergedDefault.unreadable) {
      return applyReferatDebateSlice(url, { ...mergedDefault, documentDate: null });
    }
  }

  if (!mergedAll.unreadable) return applyReferatDebateSlice(url, { ...mergedAll, documentDate: null });
  return applyReferatDebateSlice(url, { ...mergedAll, documentDate: null });
}

async function fetchPdfText(
  url: string,
  hit: SakssokSourceHit,
): Promise<{
  text: string;
  unreadable: boolean;
  note?: string;
  strategy: string;
  documentDate?: string | null;
}> {
  const safe = await assertSafeFetchUrl(url);
  if (!safe.ok) {
    return {
      text: hit.snippet ?? '',
      unreadable: true,
      note: safe.reason,
      strategy: 'pdf_blocked',
    };
  }
  try {
    const res = await safeFetch(safe.url.toString(), {
      timeoutMs: 25_000,
      headers: { Accept: 'application/pdf' },
    });
    if (!res.ok) {
      return {
        text: hit.snippet ?? '',
        unreadable: true,
        note: `HTTP ${res.status}`,
        strategy: 'pdf_http_error',
      };
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 32) {
      return { text: '', unreadable: true, note: 'Tom PDF', strategy: 'pdf_empty' };
    }
    const { ensurePdfDomMatrixPolyfill } = await import(
      '@/lib/admin/fetch/pdf-dommatrix-polyfill'
    );
    const { ensurePdfParseWorker } = await import('@/lib/admin/fetch/pdf-parse-worker');
    ensurePdfParseWorker();
    const matrixOk = await ensurePdfDomMatrixPolyfill();
    if (!matrixOk) {
      return {
        text: hit.snippet ?? '',
        unreadable: true,
        note: 'PDF-tolkning utilgjengelig (DOMMatrix)',
        strategy: 'pdf_no_dommatrix',
      };
    }
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: buffer });
    const parsed = await parser.getText();
    await parser.destroy();
    const text = decodeHtmlEntities(parsed.text ?? '').trim();
    if (text.length < 80) {
      return {
        text: hit.snippet ?? '',
        unreadable: true,
        note: 'PDF uten uttrekkbar tekst',
        strategy: 'pdf_no_text',
      };
    }
    return {
      text: text.slice(0, 80_000),
      unreadable: false,
      strategy: 'pdf_parse',
      documentDate: null,
    };
  } catch (error) {
    const note = error instanceof Error ? error.message : 'PDF-lesing feilet';
    return {
      text: hit.snippet ?? '',
      unreadable: true,
      note,
      strategy: 'pdf_error',
    };
  }
}

async function fetchRegjeringenHtmlText(
  url: string,
  hit: SakssokSourceHit,
): Promise<{ text: string; unreadable: boolean; note?: string; strategy: string }> {
  const safe = await assertSafeFetchUrl(url);
  if (!safe.ok) {
    return {
      text: hit.snippet ?? '',
      unreadable: true,
      note: safe.reason,
      strategy: 'regjeringen_blocked',
    };
  }
  try {
    const res = await safeFetch(safe.url.toString(), {
      timeoutMs: 20_000,
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) {
      const page = await fetchPageText(url);
      return mergeReadablePage(hit, page, 'regjeringen_fallback');
    }
    const html = await res.text();
    const parsed = parseExternalArticleHtml(html);
    const text = decodeHtmlEntities(
      (parsed.primaryBodyText || parsed.fullVisibleText).trim(),
    );
    if (text.length >= 120) {
      return { text: text.slice(0, 80_000), unreadable: false, strategy: 'regjeringen_article' };
    }
    const page = await fetchPageText(url);
    return mergeReadablePage(hit, page, 'regjeringen_sparse');
  } catch (error) {
    const note = error instanceof Error ? error.message : 'Kunne ikke hente siden';
    const page = await fetchPageText(url);
    const merged = mergeReadablePage(hit, page, 'regjeringen_error');
    return { ...merged, note: merged.note ?? note };
  }
}

export async function fetchSakssokSourceFullText(
  hit: SakssokSourceHit,
  options: { timeoutMs?: number } = {},
): Promise<CrawledPage & { strategy: string; documentDate?: string | null }> {
  const url = hit.url;
  void options.timeoutMs;

  if (PDF_URL.test(url)) {
    const pdf = await fetchPdfText(url, hit);
    return {
      url,
      title: hit.title,
      text: pdf.text,
      unreadable: pdf.unreadable,
      note: pdf.note,
      strategy: pdf.strategy,
      documentDate: pdf.documentDate ?? null,
    };
  }

  if (STORTINGET_PUBLICATION_PATH.test(url) || /\.stortinget\.no/i.test(hit.domain)) {
    const st = await fetchStortingetPublicationText(url, hit);
    return {
      url,
      title: hit.title,
      text: st.text,
      unreadable: st.unreadable,
      note: st.note,
      strategy: st.strategy,
      documentDate: st.documentDate ?? null,
    };
  }

  if (/regjeringen\.no/i.test(url) && !PDF_URL.test(url)) {
    const rg = await fetchRegjeringenHtmlText(url, hit);
    return {
      url,
      title: hit.title,
      text: rg.text,
      unreadable: rg.unreadable,
      note: rg.note,
      strategy: rg.strategy,
    };
  }

  const page = await fetchPageText(url);
  const merged = mergeReadablePage(hit, page, 'generic_fetch');
  return {
    url,
    title: page.title || hit.title,
    text: merged.text,
    unreadable: merged.unreadable,
    note: merged.note ?? page.note,
    strategy: merged.strategy,
  };
}

function shouldRetryFullTextFetch(diagnostic: SakssokSourceFetchDiagnostic): boolean {
  if (!diagnostic.unreadable) return false;
  if (diagnostic.strategy.startsWith('pdf')) return true;
  if (/^HTTP [45]/i.test(diagnostic.note ?? '')) return true;
  return diagnostic.strategy.includes('error') || diagnostic.strategy.includes('fallback');
}

async function enrichHitBodyFromFullTextFetchOnce(
  hit: SakssokSourceHit,
): Promise<{ hit: SakssokSourceHit; diagnostic: SakssokSourceFetchDiagnostic }> {
  const page = await fetchSakssokSourceFullText(hit);
  const chars = page.text.trim().length;
  const diagnostic: SakssokSourceFetchDiagnostic = {
    url: hit.url,
    chars,
    unreadable: page.unreadable,
    strategy: page.strategy,
    ...(page.note ? { note: page.note } : {}),
  };

  if (page.unreadable || chars < 40) {
    return {
      hit: presentSourceHit({
        ...hit,
        unreadable: page.unreadable || chars < 40,
        ...(page.note && hit.snippet ? { snippet: `${hit.snippet} (${page.note})` } : {}),
      }),
      diagnostic,
    };
  }

  const publishedAt =
    page.documentDate ??
    hit.publishedAt ??
    extractIsoDateFromNorwegianDocumentText(page.text) ??
    null;

  return {
    hit: presentSourceHit({
      ...hit,
      title: page.title || hit.title,
      bodyText: decodeHtmlEntities(page.text),
      unreadable: false,
      ...(publishedAt ? { publishedAt } : {}),
    }),
    diagnostic,
  };
}

export async function enrichHitBodyFromFullTextFetch(
  hit: SakssokSourceHit,
): Promise<{ hit: SakssokSourceHit; diagnostic: SakssokSourceFetchDiagnostic }> {
  const first = await enrichHitBodyFromFullTextFetchOnce(hit);
  if (!shouldRetryFullTextFetch(first.diagnostic)) {
    return first;
  }
  await new Promise((resolve) => setTimeout(resolve, 900));
  const second = await enrichHitBodyFromFullTextFetchOnce(hit);
  if (!second.diagnostic.unreadable && second.diagnostic.chars >= first.diagnostic.chars) {
    return second;
  }
  if (second.diagnostic.chars > first.diagnostic.chars) {
    return second;
  }
  return first;
}