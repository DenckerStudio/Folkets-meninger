import { NextResponse } from 'next/server';
import { fetchEditorialQueueItems } from '@/lib/admin/redaksjonspult/fetch-queue';
import { getGodkjenningQueueAutoArchiveDays } from '@/lib/admin/godkjenning/archive-service';
import { runLazyGodkjenningAutoArchive } from '@/lib/admin/godkjenning/queue-load';
import { verifyCronAuth } from '@/lib/cron-auth-verify';

export const dynamic = 'force-dynamic';

/** Daglig Coolify-oppgave: auto-arkiver gamle utkast i køen. */
export async function POST(request: Request) {
  const auth = verifyCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const items = await fetchEditorialQueueItems({
    includeExpiredBlog: false,
    includeAvvistBlog: false,
    approvalQueueOnly: true,
  });
  const archiveDays = await getGodkjenningQueueAutoArchiveDays();
  const result = await runLazyGodkjenningAutoArchive(items);

  return NextResponse.json({
    ok: true,
    archiveDays,
    archivedCount: result.archivedCount,
    archivedKeys: result.archivedKeys,
  });
}

export async function GET(request: Request) {
  return POST(request);
}