import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { recallHindsightMemories } from '@/lib/admin/hindsight/hindsight-admin-client';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const query = typeof record.query === 'string' ? record.query : '';
  const bankId = typeof record.bankId === 'string' ? record.bankId : undefined;

  const result = await recallHindsightMemories(query, bankId);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result);
}