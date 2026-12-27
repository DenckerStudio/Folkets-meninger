import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { getWakeupReportDraftForAdmin } from '@/lib/admin/wakeup-reports/service';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const { row, tableMissing } = await getWakeupReportDraftForAdmin(id.trim());
  if (tableMissing) {
    return NextResponse.json({ error: 'Tabellen finnes ikke ennå.' }, { status: 503 });
  }
  if (!row) {
    return NextResponse.json({ error: 'Fant ikke rapportutkastet.' }, { status: 404 });
  }

  return NextResponse.json({ row });
}