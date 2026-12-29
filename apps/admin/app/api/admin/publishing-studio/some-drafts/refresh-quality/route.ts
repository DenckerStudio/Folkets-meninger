import { publishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import { handleSomeQualityRefreshPost } from '@/lib/admin/publishing-studio/publish-studio-publish-api';
import { requireAdmin } from '@/lib/admin/gate';

export const dynamic = 'force-dynamic';

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }
  const result = await handleSomeQualityRefreshPost(publishingStudioApiDeps, auth.userId);
  return Response.json(result.body, { status: result.status });
}