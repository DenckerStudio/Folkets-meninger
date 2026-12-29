import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { getSakssokDossierById } from '@/lib/admin/research/sakssok/service';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ dossierId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { dossierId } = await context.params;
  const row = await getSakssokDossierById(dossierId?.trim() ?? '');
  if (!row) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  return NextResponse.json({ dossier: row });
}