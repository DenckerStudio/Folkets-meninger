import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { handleNyhetsbrevPatch } from '@/lib/admin/nyhetsbrev/api';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const result = await handleNyhetsbrevPatch(id, request, requireAdmin);
  return NextResponse.json(result.body, { status: result.status });
}