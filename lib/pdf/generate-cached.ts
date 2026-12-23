import { convertHtmlToPdf } from '@/lib/pdf/gotenberg';
import { readPdfFromCache, writePdfToCache } from '@/lib/pdf/cache';
import { pdfCacheObjectPath, pdfContentHash, type PdfCacheKind } from '@/lib/pdf/cache-key';
import { pdfAttachmentResponse, jsonPdfError } from '@/lib/pdf/response';

export async function generateCachedPublicPdf(args: {
  kind: PdfCacheKind;
  slugOrId: string;
  fingerprint: string;
  html: string;
  filename: string;
}): Promise<Response> {
  const contentHash = pdfContentHash([args.kind, args.slugOrId, args.fingerprint]);
  const objectPath = pdfCacheObjectPath(args.kind, args.slugOrId, contentHash);

  const cached = await readPdfFromCache(objectPath);
  if (cached) {
    return pdfAttachmentResponse(cached, args.filename, true);
  }

  const rendered = await convertHtmlToPdf(args.html);
  if (!rendered.ok) {
    return jsonPdfError(rendered.message, rendered.status);
  }

  void writePdfToCache(objectPath, rendered.pdf);
  return pdfAttachmentResponse(rendered.pdf, args.filename, false);
}

export async function generateDirectPdf(args: {
  html: string;
  filename: string;
}): Promise<Response> {
  const rendered = await convertHtmlToPdf(args.html);
  if (!rendered.ok) {
    return jsonPdfError(rendered.message, rendered.status);
  }
  return pdfAttachmentResponse(rendered.pdf, args.filename, false);
}