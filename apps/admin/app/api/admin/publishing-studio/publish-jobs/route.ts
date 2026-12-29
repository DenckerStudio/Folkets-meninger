import { publishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import {
  handlePublishJobsGet,
  handlePublishJobsPost,
} from '@/lib/admin/publishing-studio/publish-studio-publish-api';
import { requireAdmin } from '@/lib/admin/gate';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handlePublishJobsGet(publishingStudioApiDeps);
  return Response.json(result.body, { status: result.status });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }
  const result = await handlePublishJobsPost(request, publishingStudioApiDeps, auth.userId);
  return Response.json(result.body, { status: result.status });
}