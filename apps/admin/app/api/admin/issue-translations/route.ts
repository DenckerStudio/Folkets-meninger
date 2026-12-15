import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { listIssueTranslationsForAdmin } from '@/lib/issue-translations/admin-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  try {
    const items = await listIssueTranslationsForAdmin();
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json({ error: 'Kunne ikke hente oversettelser.' }, { status: 500 });
  }
}