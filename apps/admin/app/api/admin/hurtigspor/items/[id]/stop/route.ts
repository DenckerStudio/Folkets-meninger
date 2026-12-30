import { handleHurtigsporStopPost } from '@/lib/admin/hurtigspor/api';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;
  return handleHurtigsporStopPost(request, id);
}