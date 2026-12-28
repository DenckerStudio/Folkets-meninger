import { NextResponse } from 'next/server';
import { handleWeeklyNewsletterListmonkPost } from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const result = await handleWeeklyNewsletterListmonkPost(request);
  return NextResponse.json(result.body, { status: result.status });
}