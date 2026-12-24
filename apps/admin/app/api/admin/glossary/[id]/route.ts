import { NextResponse } from 'next/server';
import { handleAdminGlossaryDelete, handleAdminGlossaryPatch } from '@/lib/admin/glossary/api';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleAdminGlossaryPatch(request, id);
  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const result = await handleAdminGlossaryDelete(id);
  return NextResponse.json(result.body, { status: result.status });
}