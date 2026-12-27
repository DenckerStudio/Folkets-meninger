import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { buildWakeupReportPdfHtml } from '@/lib/admin/wakeup-reports/pdf-html';
import { getWakeupReportDraftForAdmin } from '@/lib/admin/wakeup-reports/service';
import { convertHtmlToPdf } from '@/lib/pdf/gotenberg';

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

  const pdf = await convertHtmlToPdf(buildWakeupReportPdfHtml(row));
  if (!pdf.ok) {
    return NextResponse.json({ error: pdf.message }, { status: pdf.status });
  }

  const filename = `vekkerklokke-rapport-${row.id.slice(0, 8)}.pdf`;
  return new NextResponse(Buffer.from(pdf.pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}