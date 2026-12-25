import { NextResponse } from 'next/server';
import { handleOrdVsHandlingDraftApprovePost } from '@/lib/admin/ord-vs-handling/api';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleOrdVsHandlingDraftApprovePost(id);
  return NextResponse.json(result.body, { status: result.status });
}