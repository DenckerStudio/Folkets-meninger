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
import {
  haystackLacksDistinctiveSubjectTerms,
  SAKSSOK_STORTINGET_RELEVANCE_MAX_CHARS,
} from '@/lib/admin/research/sakssok/stortinget-body-text';
import type { SakssokRelevanceProfile } from '@/lib/admin/research/sakssok/query-terms';
import { exportIdFromPublicationUrl } from '@/lib/stortinget-publication-url';
import { fetchPublikasjonHtml, fetchPublikasjonPdfBytes } from '@/lib/stortinget-publikasjon';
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

function extractLinkedPdfUrls(html: string, pageUrl: string): string[] {
  const urls = new Set<string>();
  const patterns = [
    /href=[\"']([^\"']+\.pdf(?:\?[^\"']*)?)[\"']/gi,
    /href=[\"']([^\"']*eksport\/publikasjon\?[^\"']*format=pdf[^\"']*)[\"']/gi,
  ];
  for (const re of patterns) {
    for (const match of html.matchAll(re)) {
      const raw = match[1]?.trim();
      if (!raw) continue;
      try {
        urls.add(new URL(raw, pageUrl).toString());
      } catch {
        // ignore invalid URL
      }
    }
  }
  return [...urls];
}

async function fetchStortingetLandingHtml(pageUrl: string): Promise<string | null> {
  const safe = await assertSafeFetchUrl(pageUrl);
  if (!safe.ok) return null;
  try {
    const res = await safeFetch(safe.url.toString(), {
      timeoutMs: 20_000,
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchSupplementalPdfTexts(
  html: string,
  pageUrl: string,
  hit: SakssokSourceHit,
): Promise<Array<{ text: string; strategy: string }>> {
  const out: Array<{ text: string; strategy: string }> = [];
  for (const pdfUrl of extractLinkedPdfUrls(html, pageUrl).slice(0, 4)) {
    const pdf = await fetchPdfText(pdfUrl, hit, { capChars: null });
    if (!pdf.unreadable && pdf.text.trim().length >= 80) {
      out.push({ text: pdf.text, strategy: pdf.strategy });
    }
  }
  return out;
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

function capStortingetRelevanceText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= SAKSSOK_STORTINGET_RELEVANCE_MAX_CHARS) return trimmed;
  return trimmed.slice(0, SAKSSOK_STORTINGET_RELEVANCE_MAX_CHARS);
}

async function parsePdfBufferToText(buffer: Buffer): Promise<{
  text: string;
  unreadable: boolean;
  note?: string;
}> {
  const { ensurePdfDomMatrixPolyfill } = await import('@/lib/admin/fetch/pdf-dommatrix-polyfill');
  const { ensurePdfParseWorker } = await import('@/lib/admin/fetch/pdf-parse-worker');
  ensurePdfParseWorker();
  const matrixOk = await ensurePdfDomMatrixPolyfill();
  if (!matrixOk) {
    return { text: '', unreadable: true, note: 'PDF-tolkning utilgjengelig (DOMMatrix)' };
  }
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: buffer });
  const parsed = await parser.getText();
  await parser.destroy();
  const text = decodeHtmlEntities(parsed.text ?? '').trim();
  if (text.length < 80) {
    return { text: '', unreadable: true, note: 'PDF uten uttrekkbar tekst' };
  }
  return { text, unreadable: false };
}

async function fetchStortingetPublikasjonPdf(
  exportId: string,
): Promise<{
  text: string;
  unreadable: boolean;
  note?: string;
  strategy: string;
}> {
  const buffer = await fetchPublikasjonPdfBytes(exportId);
  if (!buffer) {
    return { text: '', unreadable: true, note: 'PDF ikke tilgjengelig', strategy: 'stortinget_pdf_export' };
  }
  const parsed = await parsePdfBufferToText(buffer);
  return {
    ...parsed,
    strategy: parsed.unreadable ? 'stortinget_pdf_export' : 'stortinget_pdf_export',
  };
}

async function fetchStortingetPublicationText(
  url: string,
  hit: SakssokSourceHit,
  relevanceProfile?: SakssokRelevanceProfile,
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
      let text = capStortingetRelevanceText(pub.plainText);
      let strategy = 'stortinget_api_html';
      if (relevanceProfile && haystackLacksDistinctiveSubjectTerms(text, relevanceProfile)) {
        const pdfParts: string[] = [];
        const pdf = await fetchStortingetPublikasjonPdf(exportId);
        if (!pdf.unreadable && pdf.text.trim().length >= 80) {
          pdfParts.push(pdf.text);
        }
        for (const extra of await fetchSupplementalPdfTexts(pub.html, url, hit)) {
          pdfParts.push(extra.text);
        }
        const landingHtml = await fetchStortingetLandingHtml(url);
        if (landingHtml) {
          for (const extra of await fetchSupplementalPdfTexts(landingHtml, url, hit)) {
            pdfParts.push(extra.text);
          }
        }
        const mergedPdf = pdfParts.join('\n\n').trim();
        if (
          mergedPdf.length >= 80 &&
          (!haystackLacksDistinctiveSubjectTerms(mergedPdf, relevanceProfile) ||
            mergedPdf.length > text.length * 1.1)
        ) {
          if (haystackLacksDistinctiveSubjectTerms(text, relevanceProfile)) {
            text = capStortingetRelevanceText(mergedPdf);
            strategy = pdfParts.length > 1 ? 'stortinget_pdf_linked' : 'stortinget_pdf_export';
          } else {
            text = capStortingetRelevanceText(`${text}\n\n${mergedPdf}`);
            strategy = 'stortinget_api_html+pdf_supplement';
          }
        }
      }
      return applyReferatDebateSlice(url, {
        text,
        unreadable: false,
        strategy,
        documentDate,
      });
    }
  }

  const allUrl = publicationAllOnOnePageUrl(url);
  const allPage = await fetchPageText(allUrl);
  const mergedAll = mergeReadablePage(hit, allPage, 'stortinget_all=true');
  const capMerged = (base: typeof mergedAll) => ({
    ...base,
    text: capStortingetRelevanceText(base.text),
  });

  if (!mergedAll.unreadable && stortingetPublicationHasSubstance(mergedAll.text)) {
    return applyReferatDebateSlice(url, { ...capMerged(mergedAll), documentDate: null });
  }

  if (allUrl !== url) {
    const defaultPage = await fetchPageText(url);
    const mergedDefault = mergeReadablePage(hit, defaultPage, 'stortinget_default');
    if (!mergedDefault.unreadable) {
      return applyReferatDebateSlice(url, { ...capMerged(mergedDefault), documentDate: null });
    }
  }

  if (!mergedAll.unreadable) return applyReferatDebateSlice(url, { ...capMerged(mergedAll), documentDate: null });
  return applyReferatDebateSlice(url, { ...capMerged(mergedAll), documentDate: null });
}

async function fetchPdfText(
  url: string,
  hit: SakssokSourceHit,
  options: { capChars?: number | null } = {},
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
  const parsed = await parsePdfBufferToText(buffer);
    if (parsed.unreadable) {
      return {
        text: hit.snippet ?? '',
        unreadable: true,
        note: parsed.note,
        strategy: parsed.note?.includes('DOMMatrix') ? 'pdf_no_dommatrix' : 'pdf_no_text',
      };
    }
    const text = parsed.text;
    const cap = options.capChars === null ? text.length : (options.capChars ?? 80_000);
    return {
      text: cap >= text.length ? text : text.slice(0, cap),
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
  options: { timeoutMs?: number; relevanceProfile?: SakssokRelevanceProfile } = {},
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
    const st = await fetchStortingetPublicationText(url, hit, options.relevanceProfile);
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
  options: { relevanceProfile?: SakssokRelevanceProfile } = {},
): Promise<{ hit: SakssokSourceHit; diagnostic: SakssokSourceFetchDiagnostic }> {
  const page = await fetchSakssokSourceFullText(hit, options);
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

  const fullText = decodeHtmlEntities(page.text);
  const isStortingetPub =
    STORTINGET_PUBLICATION_PATH.test(hit.url) ||
    (hit.sourceType === 'stortinget' && /\.stortinget\.no/i.test(hit.domain));

  return {
    hit: presentSourceHit({
      ...hit,
      title: page.title || hit.title,
      bodyText: fullText,
      ...(isStortingetPub && fullText.length > 0 ? { bodyTextFull: fullText } : {}),
      unreadable: false,
      ...(publishedAt ? { publishedAt } : {}),
    }),
    diagnostic,
  };
}

export async function enrichHitBodyFromFullTextFetch(
  hit: SakssokSourceHit,
  options: { relevanceProfile?: SakssokRelevanceProfile } = {},
): Promise<{ hit: SakssokSourceHit; diagnostic: SakssokSourceFetchDiagnostic }> {
  const first = await enrichHitBodyFromFullTextFetchOnce(hit, options);
  if (!shouldRetryFullTextFetch(first.diagnostic)) {
    return first;
  }
  await new Promise((resolve) => setTimeout(resolve, 900));
  const second = await enrichHitBodyFromFullTextFetchOnce(hit, options);
  if (!second.diagnostic.unreadable && second.diagnostic.chars >= first.diagnostic.chars) {
    return second;
  }
  if (second.diagnostic.chars > first.diagnostic.chars) {
    return second;
  }
  return first;
}