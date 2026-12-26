import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadUmamiActiveVisitors } from '@/lib/admin/analytics/umami-active';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const result = await loadUmamiActiveVisitors();
  return NextResponse.json(result);
}