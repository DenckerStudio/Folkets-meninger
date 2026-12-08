import { NextResponse } from 'next/server';
import {
  discardAppChangelogEntry,
  editUnpublishedAppChangelogEntry,
  listUnpublishedAppChangelogEntries,
  mergeAppChangelogEntries,
  postponeAppChangelogEntry,
  publishAppChangelogEntry,
} from '@/lib/admin/app-future';
import { requireAdmin } from '@/lib/admin/gate';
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
    const entries = await listUnpublishedAppChangelogEntries(auth.userId);
    return NextResponse.json({ entries });
  } catch (error) {
    logPostgrestError('[admin/changelog/unpublished] list failed', error);
    return NextResponse.json({ error: 'Kunne ikke laste upubliserte oppføringer.' }, { status: 500 });
  }
}

type UnpublishedAction = 'merge' | 'edit' | 'publish' | 'discard' | 'postpone';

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
    const action = payload.action as UnpublishedAction;
    const id = typeof payload.id === 'string' ? payload.id.trim() : '';

    switch (action) {
      case 'publish': {
        if (!id) {
          return NextResponse.json({ error: 'Mangler innlegg' }, { status: 400 });
        }
        await publishAppChangelogEntry(auth.userId, id);
        return NextResponse.json({ ok: true, id });
      }
      case 'discard': {
        if (!id) {
          return NextResponse.json({ error: 'Mangler innlegg' }, { status: 400 });
        }
        await discardAppChangelogEntry(auth.userId, id);
        return NextResponse.json({ ok: true, id });
      }
      case 'postpone': {
        if (!id) {
          return NextResponse.json({ error: 'Mangler innlegg' }, { status: 400 });
        }
        const until =
          typeof payload.until === 'string' && payload.until.trim() ? payload.until.trim() : null;
        await postponeAppChangelogEntry(auth.userId, id, until);
        return NextResponse.json({ ok: true, id });
      }
      case 'edit': {
        if (!id) {
          return NextResponse.json({ error: 'Mangler innlegg' }, { status: 400 });
        }
        const parsed = validateChangelogInput({
          title: payload.title,
          body: payload.body,
          publish: false,
        });
        if ('error' in parsed) {
          return NextResponse.json({ error: parsed.error }, { status: 400 });
        }
        await editUnpublishedAppChangelogEntry(auth.userId, id, parsed.title, parsed.body);
        return NextResponse.json({ ok: true, id });
      }
      case 'merge': {
        const ids = Array.isArray(payload.ids)
          ? payload.ids.filter((row): row is string => typeof row === 'string' && row.trim().length > 0)
          : [];
        if (ids.length < 2) {
          return NextResponse.json({ error: 'Velg minst to oppføringer å slå sammen.' }, { status: 400 });
        }
        const parsed = validateChangelogInput({
          title: payload.title,
          body: payload.body,
          publish: false,
        });
        if ('error' in parsed) {
          return NextResponse.json({ error: parsed.error }, { status: 400 });
        }
        const mergedId = await mergeAppChangelogEntries(auth.userId, ids, parsed.title, parsed.body);
        return NextResponse.json({ ok: true, id: mergedId });
      }
      default:
        return NextResponse.json({ error: 'Ugyldig handling' }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.toLowerCase().includes('not found')) {
      return NextResponse.json({ error: 'Innlegget ble ikke funnet' }, { status: 404 });
    }
    console.error('[admin/changelog/unpublished] action failed', error);
    return NextResponse.json({ error: 'Kunne ikke utføre handlingen.' }, { status: 500 });
  }
}