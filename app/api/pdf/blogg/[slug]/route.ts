import { generateCachedPublicPdf } from '@/lib/pdf/generate-cached';
import { jsonPdfError } from '@/lib/pdf/response';
import { checkPdfExportRateLimit } from '@/lib/pdf/rate-limit';
import { resolveBloggArticlePdf } from '@/lib/pdf/resolve-blogg-article';
import { isGotenbergConfigured, PDF_UNAVAILABLE_MESSAGE } from '@/lib/pdf/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const rateLimited = await checkPdfExportRateLimit(request, 'pdf-blogg');
  if (rateLimited) return rateLimited;

  if (!isGotenbergConfigured()) {
    return jsonPdfError(PDF_UNAVAILABLE_MESSAGE, 503);
  }

  const { slug } = await params;
  const resolved = await resolveBloggArticlePdf(slug);
  if (!resolved.ok) {
    return jsonPdfError(resolved.error, resolved.status);
  }

  return generateCachedPublicPdf({
    kind: 'blogg',
    slugOrId: slug.trim(),
    fingerprint: resolved.fingerprint,
    html: resolved.html,
    filename: resolved.filename,
  });
}