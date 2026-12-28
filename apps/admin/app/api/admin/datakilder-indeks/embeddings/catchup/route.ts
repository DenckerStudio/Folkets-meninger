import { after, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  preparePipelineCatchup,
  runEmbeddingCatchupIngest,
} from '@/lib/n8n/pipeline-catchup';
import { pipelineCatchupUserMessage } from '@/lib/n8n/pipeline-catchup-user-message';

export const dynamic = 'force-dynamic';

export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { result, embeddingIssueIds } = await preparePipelineCatchup();
    after(() => {
      void runEmbeddingCatchupIngest(embeddingIssueIds).catch((err) => {
        console.warn('[datakilder-indeks] Embedding catch-up feilet:', err);
      });
    });
    return NextResponse.json({
      ok: true,
      triggered: result,
      message: pipelineCatchupUserMessage(result),
    });
  } catch (err) {
    console.warn('[datakilder-indeks] Catch-up feilet:', err);
    return NextResponse.json({ error: 'Kunne ikke starte oppfrisking' }, { status: 502 });
  }
}