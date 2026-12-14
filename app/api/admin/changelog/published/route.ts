import { NextResponse } from 'next/server';
import {
  editPublishedAppChangelogEntry,
  listPublishedAppChangelogEntries,
  unpublishAppChangelogEntry,
} from '@/lib/admin/app-future';
import { requireAdmin } from '@/lib/admin/gate';
import { parsePublishedChangelogAction } from '@/lib/admin/changelog-published-action';
import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { validateChangelogInput } from '@/lib/appens-fremtid/validate';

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
    const entries = await listPublishedAppChangelogEntries(auth.userId);
    return NextResponse.json({ entries });
  } catch (error) {
    logPostgrestError('[admin/changelog/published] list failed', error);
    return NextResponse.json({ error: 'Kunne ikke laste publiserte oppføringer.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const parsed = parsePublishedChangelogAction(payload);
    if ('error' in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    if (parsed.action === 'unpublish') {
      await unpublishAppChangelogEntry(auth.userId, parsed.id);
      return NextResponse.json({ ok: true, id: parsed.id });
    }

    const validated = validateChangelogInput({
      title: parsed.title,
      body: parsed.body,
      publish: false,
    });
    if ('error' in validated) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    await editPublishedAppChangelogEntry(auth.userId, parsed.id, validated.title, validated.body);
    return NextResponse.json({ ok: true, id: parsed.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.toLowerCase().includes('not found')) {
      return NextResponse.json({ error: 'Innlegget ble ikke funnet' }, { status: 404 });
    }
    console.error('[admin/changelog/published] action failed', error);
    return NextResponse.json({ error: 'Kunne ikke utføre handlingen.' }, { status: 500 });
  }
}