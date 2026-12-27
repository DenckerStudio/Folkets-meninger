import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { runAdminCommandSearch } from '@/lib/admin/command-search/run-search';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get('q') ?? '';

  const result = await runAdminCommandSearch(q, auth.userId);
  return NextResponse.json(result);
}