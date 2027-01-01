import { after, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { editBlogDraft, isBlogDraftEditConfigured, parseEditBlogDraftBody } from '@/lib/admin/blog-draft-edit';
import {
  listBlogDraftsForReview,
  listExpiredBlogDraftsForReview,
  restoreExpiredBlogDraft,
} from '@/lib/admin/blog-review';
import { countBlogPublishedOrScheduledTodayOslo } from '@/lib/admin/editorial-scheduling/blog-day-count';
import { scheduleBackgroundInterestScoring } from '@/lib/admin/editorial-insight/blog-drafts-interest-background';
import { draftNeedsLocalAiInterestScore } from '@/lib/admin/editorial-insight/interest-score-eligibility';
import { preparePendingBlogDraftsForList } from '@/lib/admin/editorial-insight/blog-drafts-list-interest';
import { isCmsConfigured } from '@/lib/cms/payload-client';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!isCmsConfigured()) {
    return NextResponse.json({ drafts: [], cmsConfigured: false, editEnabled: false });
  }

  const url = new URL(request.url);
  const queue = url.searchParams.get('queue') === 'expired' ? 'expired' : 'pending';
  const includeAvvist =
    url.searchParams.get('include_rejected') === '1' ||
    url.searchParams.get('vis_avviste') === '1';
  const sort =
    url.searchParams.get('sort') === '-updatedAt' ? ('-updatedAt' as const) : ('interest' as const);
  const listOptions = { includeAvvist };

  try {
    const [rawDrafts, blogToday] = await Promise.all([
      queue === 'expired'
        ? listExpiredBlogDraftsForReview(40, listOptions)
        : listBlogDraftsForReview(40, listOptions),
      countBlogPublishedOrScheduledTodayOslo(),
    ]);
    const drafts =
      queue === 'pending' ? await preparePendingBlogDraftsForList(rawDrafts, sort) : rawDrafts;

    if (queue === 'pending') {
      const needsAi = rawDrafts.filter((row) => draftNeedsLocalAiInterestScore(row));
      if (needsAi.length > 0) {
        after(() => {
          const run = scheduleBackgroundInterestScoring(needsAi);
          if (run) {
            void run.catch((error) => {
              console.error('blog-drafts background interest scoring failed', error);
            });
          }
        });
      }
    }

    return NextResponse.json({
      drafts,
      cmsConfigured: true,
      editEnabled: isBlogDraftEditConfigured(),
      queue,
      sort,
      blogPostsTodayOslo: blogToday.count,
      blogCalendarConfigured: blogToday.configured,
    });
  } catch (error) {
    console.error('blog-drafts list failed', error);
    return NextResponse.json({ error: 'Kunne ikke hente bloggutkast.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!isCmsConfigured()) {
    return NextResponse.json({ error: 'Blogg er ikke tilgjengelig.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig forespørsel.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Ugyldig forespørsel.' }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const action = record.action;

  if (action === 'restore') {
    const id = typeof record.id === 'string' ? record.id : null;
    if (!id) {
      return NextResponse.json({ error: 'Mangler id eller handling.' }, { status: 400 });
    }
    try {
      const expectedAt = typeof record.expectedAt === 'string' ? record.expectedAt : undefined;
      const result = await restoreExpiredBlogDraft(id, expectedAt);
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
      return NextResponse.json({ ok: true, id, action });
    } catch (error) {
      console.error('blog-drafts restore failed', error);
      return NextResponse.json({ error: 'Kunne ikke gjenopprette utkast.' }, { status: 500 });
    }
  }

  if (action === 'edit') {
    const parsed = parseEditBlogDraftBody(body);
    if (!parsed.ok) {
      return NextResponse.json(
        {
          error: parsed.error,
          ...(parsed.fields && Object.keys(parsed.fields).length > 0 ? { fields: parsed.fields } : {}),
        },
        { status: parsed.status },
      );
    }
    try {
      const result = await editBlogDraft(parsed.input);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json({
        ok: true,
        id: result.id,
        action: 'edit',
        draft: result.draft,
      });
    } catch (error) {
      console.error('blog-drafts edit failed', error);
      return NextResponse.json({ error: 'Kunne ikke lagre endringer.' }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Mangler id eller handling.' }, { status: 400 });
}
