import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { checkRateLimit } from '@/lib/rate-limit';
import { sakssokSubSearchSchema } from '@/lib/admin/research/sakssok/schema';
import {
  createSakssokDossier,
  listSakssokDossiers,
  queueSakssokJob,
} from '@/lib/admin/research/sakssok/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const rows = await listSakssokDossiers(40);
  return NextResponse.json({ rows });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = await checkRateLimit(`admin:sakssok:${auth.userId}`, 8, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { message: 'For mange søk. Vent litt før du prøver igjen.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const problem = typeof body.problem_statement === 'string' ? body.problem_statement.trim() : '';
  if (problem.length < 3 || problem.length > 500) {
    return NextResponse.json({ message: 'Oppgi et problem (3–500 tegn).' }, { status: 400 });
  }

  let subSearches;
  if (Array.isArray(body.sub_searches)) {
    subSearches = body.sub_searches
      .map((row) => sakssokSubSearchSchema.safeParse(row))
      .filter((r) => r.success)
      .map((r) => r.data);
  }

  const row = await createSakssokDossier({
    problemStatement: problem,
    subSearches,
    createdBy: auth.userId,
  });
  queueSakssokJob(row.id);

  return NextResponse.json({ dossier: row });
}