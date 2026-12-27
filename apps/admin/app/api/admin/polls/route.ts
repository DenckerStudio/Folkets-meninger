import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { normalizeFormbricksPollDraftFields } from '@/lib/admin/formbricks/poll-draft-fields';
import { preparePollPublicTextForPublish } from '@/lib/admin/uten-kontekst';
import { updateCitizenPollDraftText } from '@/lib/polls/update-citizen-poll-draft';
import { SYSTEM_REELS_RETIRED_ADMIN_MESSAGE } from '@/lib/polls/system-reels-retired';
import {
  archivePoll,
  getPollById,
  listExpiredSystemReelDrafts,
  listSystemPollDrafts,
  publishPoll,
  publishPollWithPublicText,
  restoreExpiredReelDraft,
} from '@/lib/polls/service';

export const dynamic = 'force-dynamic';

function pollPatchErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return '';
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const queue = url.searchParams.get('queue') === 'expired' ? 'expired' : 'pending';
  const drafts =
    queue === 'expired' ? await listExpiredSystemReelDrafts(50) : await listSystemPollDrafts(50);
  return NextResponse.json({ drafts, queue });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Serveren er ikke konfigurert' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id : null;
    const action =
      body.action === 'publish' ||
      body.action === 'archive' ||
      body.action === 'restore' ||
      body.action === 'update_draft'
        ? body.action
        : null;
    if (!id || !action) {
      return NextResponse.json({ error: 'Mangler id eller handling' }, { status: 400 });
    }

    if (action === 'update_draft') {
      const fields = body.fields;
      if (!fields || typeof fields !== 'object') {
        return NextResponse.json({ error: 'Mangler felter' }, { status: 400 });
      }
      const record = fields as { headline?: unknown; question?: unknown; summary?: unknown };
      const normalized = normalizeFormbricksPollDraftFields({
        headline: record.headline,
        question: record.question,
        summary: record.summary,
      });
      if (!normalized.ok) {
        return NextResponse.json({ error: normalized.error }, { status: 400 });
      }
      const result = await updateCitizenPollDraftText(id, normalized.value);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json({ ok: true, id, action });
    }

    if (action === 'restore') {
      const pollId = await restoreExpiredReelDraft(id, auth.userId);
      return NextResponse.json({ ok: true, id: pollId, action });
    }

    if (action === 'publish') {
      const poll = await getPollById(id);
      if (!poll) {
        return NextResponse.json({ error: 'Avstemning ikke funnet' }, { status: 404 });
      }
      if (poll.track === 'system') {
        return NextResponse.json({ error: SYSTEM_REELS_RETIRED_ADMIN_MESSAGE }, { status: 410 });
      }
      const prepared = preparePollPublicTextForPublish(poll);
      if ('error' in prepared) {
        return NextResponse.json({ error: prepared.error }, { status: 400 });
      }
      const pollId = prepared.textChanged
        ? await publishPollWithPublicText(id, {
            title: prepared.title,
            neutralSummary: prepared.neutralSummary,
          })
        : await publishPoll(id);
      return NextResponse.json({ ok: true, id: pollId, action });
    }

    const pollId = await archivePoll(id);
    return NextResponse.json({ ok: true, id: pollId, action });
  } catch (error) {
    const message = pollPatchErrorMessage(error);
    if (message.toLowerCase().includes('not a draft') || message.toLowerCase().includes('cannot be archived')) {
      return NextResponse.json({ error: 'Utkastet kan ikke oppdateres' }, { status: 409 });
    }
    if (message.toLowerCase().includes('not found')) {
      return NextResponse.json({ error: 'Avstemning ikke funnet' }, { status: 404 });
    }
    console.error('Admin poll patch failed', error);
    return NextResponse.json({ error: 'Kunne ikke oppdatere utkast' }, { status: 500 });
  }
}
