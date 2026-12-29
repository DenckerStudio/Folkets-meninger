import { publishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import { handleSomeQualityRefreshPost } from '@/lib/admin/publishing-studio/publish-studio-publish-api';
import { requireAdmin } from '@/lib/admin/gate';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get('limit') ?? '6');
  const offset = Number(url.searchParams.get('offset') ?? '0');
  const result = await handleSomeQualityRefreshPost(publishingStudioApiDeps, auth.userId, {
    limit: Number.isFinite(limit) ? limit : 6,
    offset: Number.isFinite(offset) ? offset : 0,
  });
  return Response.json(result.body, { status: result.status });
}