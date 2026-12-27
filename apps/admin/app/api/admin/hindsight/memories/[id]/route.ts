import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { getHindsightMemoryById } from '@/lib/admin/hindsight/hindsight-admin-client';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const memoryId = id?.trim();
  if (!memoryId) {
    return NextResponse.json({ error: 'Ugyldig minne-ID' }, { status: 400 });
  }

  const result = await getHindsightMemoryById(memoryId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ memory: result.memory });
}