import { handleContactPost } from '@/lib/contact/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleContactPost(request);
}