import { requireAdmin } from '@/lib/admin/gate';
import { checkPublishingReadiness } from '@/lib/admin/system-health/publishing-readiness';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const auth = await Promise.race([
      requireAdmin(),
      new Promise<null>(resolve => {
        timer = setTimeout(() => resolve(null), 2000);
      }),
    ]);
    if (!auth) throw new Error();
    if (!auth.ok) return Response.json({ ok: false }, { status: auth.status, headers });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers });
  } finally {
    clearTimeout(timer);
  }

  const result = await checkPublishingReadiness();
  if (result === 'unknown') {
    return Response.json({ status: 'degraded', publishingCandidates: result }, {
      status: 503, headers: { ...headers, 'Retry-After': '30' },
    });
  }
  return Response.json({ status: 'ready', publishingCandidates: result }, { headers });
}
