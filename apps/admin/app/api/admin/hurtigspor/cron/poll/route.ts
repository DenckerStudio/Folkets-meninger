import { handleHurtigsporCronPollPost } from '@/lib/admin/hurtigspor/api';

export async function POST(request: Request): Promise<Response> {
  return handleHurtigsporCronPollPost(request);
}