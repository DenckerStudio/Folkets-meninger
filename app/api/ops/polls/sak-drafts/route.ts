import { NextResponse } from 'next/server';
import { cronAuthResponse } from '@/lib/cron-auth';
import { verifyOpsSecret } from '@/lib/ops-auth';
import {
  createOpsSakPollDraft,
  parseSakPollDraftOpsBody,
  sakPollDraftOpsHttpStatus,
} from '@/lib/polls/ops/sak-poll-draft';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) {
    return cronAuthResponse(auth);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Ugyldig JSON' }, { status: 400 });
  }

  const parsed = parseSakPollDraftOpsBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  }

  try {
    const result = await createOpsSakPollDraft(parsed.input);
    const status = sakPollDraftOpsHttpStatus(result);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error_code: result.error_code,
          message: result.message,
          ...(result.poll_id ? { poll_id: result.poll_id } : {}),
        },
        { status },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        poll_id: result.poll_id,
        issue_id: result.issue_id,
        research_topic_id: result.research_topic_id,
        created: result.created,
      },
      { status },
    );
  } catch (error) {
    console.error('[ops/polls/sak-drafts]', error);
    return NextResponse.json(
      { ok: false, error: 'Uventet serverfeil ved lagring av sak-avstemningsutkast' },
      { status: 500 },
    );
  }
}