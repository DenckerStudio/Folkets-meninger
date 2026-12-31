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

  const items = await fetchEditorialQueueItems({
    includeExpiredBlog: false,
    includeAvvistBlog: false,
    approvalQueueOnly: true,
  });
  const result = await runLazyGodkjenningAutoArchive(items);

  console.info('[godkjenning-queue-auto-archive]', {
    archiveDays: result.archiveDays,
    archivedCount: result.archivedCount,
  });

  return NextResponse.json({
    ok: true,
    archiveDays: result.archiveDays,
    archivedCount: result.archivedCount,
    archivedKeys: result.archivedKeys,
  });
}

export async function GET(request: Request) {
  return POST(request);
}