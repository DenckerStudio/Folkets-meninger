import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevCurrentGet } from '@/lib/admin/nyhetsbrev/api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const result = await handleNyhetsbrevCurrentGet(requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}