import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { buildWeeklyNewsletterDraft } from '@/lib/admin/publishing-studio/weekly-newsletter/build-html';
import { loadWeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/build-sources';

export const dynamic = 'force-dynamic';

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sources = await loadWeeklyNewsletterSources();
  const draft = buildWeeklyNewsletterDraft(sources);
  return NextResponse.json({ draft });
}