import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevApprovePost } from '@/lib/admin/nyhetsbrev/api';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const result = await handleNyhetsbrevApprovePost(id, request, requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}