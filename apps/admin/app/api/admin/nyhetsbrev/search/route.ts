import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevSearchGet } from '@/lib/admin/nyhetsbrev/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const result = await handleNyhetsbrevSearchGet(request, requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}