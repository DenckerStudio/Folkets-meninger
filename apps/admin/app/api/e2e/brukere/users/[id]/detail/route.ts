import { NextResponse } from 'next/server';
import { isBrukereDetailE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import { getAdminUserDetail } from '@/lib/admin/users/detail';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  if (!isBrukereDetailE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  const { id } = await context.params;
  const detail = await getAdminUserDetail('e2e-admin', id);
  if (!detail) {
    return NextResponse.json({ error: 'Bruker ikke funnet' }, { status: 404 });
  }
  return NextResponse.json(detail);
}