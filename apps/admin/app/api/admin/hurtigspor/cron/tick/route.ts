import { handleHurtigsporCronTickPost } from '@/lib/admin/hurtigspor/api';

export async function POST(request: Request): Promise<Response> {
  return handleHurtigsporCronTickPost(request);
}