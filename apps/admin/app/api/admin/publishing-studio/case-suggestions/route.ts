import { publishingStudioApiDeps } from '@/lib/admin/publishing-studio/api';
import { handleCaseSuggestionsGet } from '@/lib/admin/publishing-studio/publish-studio-publish-api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleCaseSuggestionsGet(publishingStudioApiDeps);
  return Response.json(result.body, { status: result.status });
}