import { NextResponse } from 'next/server';
import { handleInternalAdminNotifyPost } from '@/lib/admin/notifications/internal-notify-api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const result = await handleInternalAdminNotifyPost(request);
  return NextResponse.json(result.body, { status: result.status });
}