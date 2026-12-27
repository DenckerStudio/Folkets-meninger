import { NextResponse } from 'next/server';
import { isBrukereDetailE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import { e2eListUsers } from '@/lib/admin/henvendelser/e2e-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isBrukereDetailE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const users = e2eListUsers();
  return NextResponse.json({
    page: 1,
    pageSize: users.length,
    total: users.length,
    users,
  });
}