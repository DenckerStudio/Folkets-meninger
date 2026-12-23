import { NextResponse } from 'next/server';
import { sanitizePdfFilename } from '@/lib/pdf/filename';

const PDF_CACHE_CONTROL = 'private, max-age=3600';

export function jsonPdfError(message: string, status: number, extra?: Record<string, string>): Response {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: extra,
    },
  );
}

export function pdfAttachmentResponse(pdf: Uint8Array, filename: string, cacheHit: boolean): Response {
  const safeName = sanitizePdfFilename(filename);
  const body = Buffer.from(pdf);
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeName.replace(/"/g, '')}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      'Cache-Control': cacheHit ? 'public, max-age=86400, stale-while-revalidate=604800' : PDF_CACHE_CONTROL,
      'X-PDF-Cache': cacheHit ? 'hit' : 'miss',
    },
  });
}