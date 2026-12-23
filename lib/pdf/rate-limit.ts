import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';

export async function checkPdfExportRateLimit(
  request: Request,
  bucketPrefix: string,
): Promise<Response | null> {
  const ip = trustedClientIp(request);
  const rate = await checkRateLimit(`${bucketPrefix}:ip:${ip}`, 12, 60_000);
  if (!rate.ok) {
    return new Response(
      JSON.stringify({ error: 'For mange forespørsler. Prøv igjen om litt.' }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(rate.retryAfterSeconds),
        },
      },
    );
  }
  return null;
}