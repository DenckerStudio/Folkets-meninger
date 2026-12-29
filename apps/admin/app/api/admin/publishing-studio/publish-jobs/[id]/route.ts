import { publishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import { handlePublishJobPatch } from '@/lib/admin/publishing-studio/publish-studio-publish-api';
import { requireAdmin } from '@/lib/admin/gate';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await params;
  const result = await handlePublishJobPatch(id, request, publishingStudioApiDeps, auth.userId);
  return Response.json(result.body, { status: result.status });
}