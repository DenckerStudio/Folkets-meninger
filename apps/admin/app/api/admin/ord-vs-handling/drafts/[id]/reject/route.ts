import { NextResponse } from 'next/server';
import { handleOrdVsHandlingDraftRejectPost } from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleOrdVsHandlingDraftRejectPost(id, request);
  return NextResponse.json(result.body, { status: result.status });
}