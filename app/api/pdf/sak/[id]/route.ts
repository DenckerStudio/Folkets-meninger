import { generateCachedPublicPdf } from '@/lib/pdf/generate-cached';
import { jsonPdfError } from '@/lib/pdf/response';
import { checkPdfExportRateLimit } from '@/lib/pdf/rate-limit';
import { resolveSakBriefPdf } from '@/lib/pdf/resolve-sak-brief';
import { isGotenbergConfigured, PDF_UNAVAILABLE_MESSAGE } from '@/lib/pdf/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const rateLimited = await checkPdfExportRateLimit(request, 'pdf-sak');
  if (rateLimited) return rateLimited;

  if (!isGotenbergConfigured()) {
    return jsonPdfError(PDF_UNAVAILABLE_MESSAGE, 503);
  }

  const { id } = await params;
  const resolved = await resolveSakBriefPdf(id);
  if (!resolved.ok) {
    return jsonPdfError(resolved.error, resolved.status);
  }

  return generateCachedPublicPdf({
    kind: 'sak',
    slugOrId: id.trim(),
    fingerprint: resolved.fingerprint,
    html: resolved.html,
    filename: resolved.filename,
  });
}