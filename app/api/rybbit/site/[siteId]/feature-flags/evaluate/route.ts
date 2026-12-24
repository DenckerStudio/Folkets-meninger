import { proxyToRybbit } from '@/lib/analytics/rybbit-proxy';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ siteId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { siteId } = await context.params;
  return proxyToRybbit(
    `/api/site/${encodeURIComponent(siteId)}/feature-flags/evaluate`,
    request,
  );
}