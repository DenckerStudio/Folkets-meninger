import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import {
  approveDebateSummaryBlogDraft,
  discardDebateSummaryDraft,
  publishDebateSummaryOpinionDraft,
  setDebateSummarySakLinkDecision,
  updateDebateSummaryDraftContent,
} from '@/lib/admin/research/debate-summary-drafts';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ draftId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { draftId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Ugyldig body' }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const result = await updateDebateSummaryDraftContent({
    draftId: draftId.trim(),
    title: typeof record.title === 'string' ? record.title : undefined,
    excerpt: typeof record.excerpt === 'string' ? record.excerpt : undefined,
    body_md: typeof record.body_md === 'string' ? record.body_md : undefined,
    opinion_stance: typeof record.opinion_stance === 'string' ? record.opinion_stance : undefined,
    opinion_points: record.opinion_points,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { draftId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Ugyldig body' }, { status: 400 });
  }

  const action = (body as Record<string, unknown>).action;
  const id = draftId.trim();

  if (action === 'discard') {
    const result = await discardDebateSummaryDraft(id);
    return result.ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: result.error }, { status: 400 });
  }

  if (action === 'approve_blog') {
    const result = await approveDebateSummaryBlogDraft(id);
    return result.ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: result.error }, { status: 400 });
  }

  if (action === 'publish_opinion') {
    const result = await publishDebateSummaryOpinionDraft(id);
    return result.ok
      ? NextResponse.json({ ok: true, opinion_id: result.opinionId })
      : NextResponse.json({ error: result.error }, { status: 400 });
  }

  if (action === 'sak_link') {
    const record = body as Record<string, unknown>;
    const decision = record.decision;
    if (decision !== 'accepted' && decision !== 'rejected') {
      return NextResponse.json({ error: 'Ugyldig beslutning' }, { status: 400 });
    }
    const result = await setDebateSummarySakLinkDecision({
      draftId: id,
      decision,
      issueId: typeof record.issue_id === 'string' ? record.issue_id : null,
    });
    return result.ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ error: 'Ukjent handling' }, { status: 400 });
}