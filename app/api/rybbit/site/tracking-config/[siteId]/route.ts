import { proxyToRybbit } from '@/lib/analytics/rybbit-proxy';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ siteId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { siteId } = await context.params;
  return proxyToRybbit(`/api/site/tracking-config/${encodeURIComponent(siteId)}`, request);
}