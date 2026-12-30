import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevRejectPost } from '@/lib/admin/nyhetsbrev/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const result = await handleNyhetsbrevRejectPost(id, request, requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}