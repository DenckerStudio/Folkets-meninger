import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { retainHindsightMemory } from '@/lib/admin/hindsight/hindsight-admin-client';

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
  const content = typeof record.content === 'string' ? record.content : '';
  const documentId = typeof record.documentId === 'string' ? record.documentId : undefined;
  const context = typeof record.context === 'string' ? record.context : undefined;
  const bankId = typeof record.bankId === 'string' ? record.bankId : undefined;

  const result = await retainHindsightMemory({ content, documentId, context, bankId });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result, { status: 201 });
}