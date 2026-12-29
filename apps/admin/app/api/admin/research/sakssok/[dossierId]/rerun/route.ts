import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { checkRateLimit } from '@/lib/rate-limit';
import { sakssokSubSearchSchema } from '@/lib/admin/research/sakssok/schema';
import {
  getSakssokDossierById,
  queueSakssokJob,
  updateSakssokSubSearches,
} from '@/lib/admin/research/sakssok/service';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ dossierId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const rate = await checkRateLimit(`admin:sakssok-rerun:${auth.userId}`, 12, 60_000);
  if (!rate.ok) {
    return NextResponse.json({ message: 'For mange forespørsler.' }, { status: 429 });
  }

  const { dossierId } = await context.params;
  const existing = await getSakssokDossierById(dossierId?.trim() ?? '');
  if (!existing) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const subSearches = Array.isArray(body.sub_searches)
    ? body.sub_searches
        .map((row) => sakssokSubSearchSchema.safeParse(row))
        .filter((r) => r.success)
        .map((r) => r.data)
    : existing.sub_searches;

  const row = await updateSakssokSubSearches(existing.id, subSearches);
  if (!row) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  queueSakssokJob(row.id);
  return NextResponse.json({ dossier: row });
}