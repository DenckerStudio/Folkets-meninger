import { NextResponse } from 'next/server';
import { handleSomeDraftPostizPlanPost } from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleSomeDraftPostizPlanPost(id.trim(), request);
  return NextResponse.json(result.body, { status: result.status });
}