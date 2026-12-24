import { NextResponse } from 'next/server';
import {
  handleSomeDraftGet,
  handleSomeDraftPatch,
} from '@/lib/admin/publishing-studio/api';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleSomeDraftGet(id.trim());
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleSomeDraftPatch(id.trim(), request);
  return NextResponse.json(result.body, { status: result.status });
}