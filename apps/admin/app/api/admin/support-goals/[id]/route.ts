import { NextResponse } from 'next/server';
import { handleSupportGoalDelete, handleSupportGoalPatch } from '@/lib/admin/support-goals/api';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleSupportGoalPatch(request, id);
  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleSupportGoalDelete(id);
  return NextResponse.json(result.body, { status: result.status });
}