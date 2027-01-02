import { parseStortingetDocumentDateFromHtml } from '@/lib/admin/research/sakssok/document-date';
import { stortingetUrl } from '@/lib/stortinget-utils';
import { htmlToPlainText, sanitizeStortingetHtml, wrapDocumentHtmlForDisplay } from '@/lib/html-document';

const FETCH_TIMEOUT_MS = 20_000;

export type FetchedPublikasjon = {
  html: string;
  displayHtml: string;
  plainText: string;
  mimeType: 'text/html';
  documentDate: string | null;
};

export async function fetchPublikasjonPdfBytes(exportId: string): Promise<Buffer | null> {
  const url = stortingetUrl('/eksport/publikasjon', {
    publikasjonid: exportId,
    format: 'pdf',
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/pdf' },
      next: { revalidate: 86_400 },
    });
    if (!response.ok) {
      console.warn(`[publikasjon] PDF ${exportId} returned ${response.status}`);
      return null;
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer.length >= 32 ? buffer : null;
  } catch (error) {
    console.warn(`[publikasjon] Failed to fetch PDF ${exportId}:`, error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublikasjonHtml(exportId: string): Promise<FetchedPublikasjon | null> {
  const url = stortingetUrl('/eksport/publikasjon', {
    publikasjonid: exportId,
    format: 'html',
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'text/html' },
      next: { revalidate: 86_400 },
    });

    if (!response.ok) {
      console.warn(`[publikasjon] ${exportId} returned ${response.status}`);
      return null;
    }

    const rawHtml = await response.text();
    const documentDate = parseStortingetDocumentDateFromHtml(rawHtml);
    const sanitized = sanitizeStortingetHtml(rawHtml);
    if (!sanitized) return null;

    const plainText = htmlToPlainText(sanitized);
    if (!plainText) return null;

    return {
      html: sanitized,
      displayHtml: wrapDocumentHtmlForDisplay(sanitized, exportId),
      plainText,
      mimeType: 'text/html',
      documentDate,
    };
  } catch (error) {
    console.warn(`[publikasjon] Failed to fetch ${exportId}:`, error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
