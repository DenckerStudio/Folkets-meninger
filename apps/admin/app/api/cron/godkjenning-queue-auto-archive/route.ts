import { NextResponse } from 'next/server';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import { runLazyGodkjenningAutoArchive } from '@/lib/admin/godkjenning/queue-load';
import { verifyCronAuth } from '@/lib/cron-auth-verify';

export const dynamic = 'force-dynamic';

/** Daglig Coolify-oppgave: auto-arkiver gamle utkast i køen. */
export async function POST(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const items = await fetchEditorialQueueItems({
      includeExpiredBlog: false,
      includeAvvistBlog: false,
      approvalQueueOnly: true,
    });
    const result = await runLazyGodkjenningAutoArchive(items);
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Kunne ikke lese arkivgrunnlaget.' }, { status: 500 });
  }
}
