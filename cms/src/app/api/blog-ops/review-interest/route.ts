import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '@payload-config';
import { isAgent } from '@/access/roles';
import {
  REVIEW_INTEREST_ONLY_CONTEXT,
  type ReviewInterestPatch,
} from '@/lib/reviewInterestFields';

export const dynamic = 'force-dynamic';

type ReviewInterestBody = {
  id?: string;
  interestScore?: number;
  interestRationale?: string;
  interestAiUsed?: boolean;
  ifUnmodifiedSince?: string | null;
};

function asReviewRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object') return { ...(value as Record<string, unknown>) };
  return {};
}

export async function POST(request: Request) {
  const payload = await getPayload({ config });
  const authResult = await payload.auth({ headers: request.headers });
  const user = authResult.user;
  if (!user || !isAgent(user as { role?: string })) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: ReviewInterestBody;
  try {
    body = (await request.json()) as ReviewInterestBody;
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ error: 'Mangler id' }, { status: 400 });
  }

  const interestScoreRaw = body.interestScore;
  if (typeof interestScoreRaw !== 'number' || !Number.isFinite(interestScoreRaw)) {
    return NextResponse.json({ error: 'Ugyldig interestScore' }, { status: 400 });
  }
  const interestScore = Math.max(0, Math.min(100, Math.round(interestScoreRaw)));

  const interestRationale =
    typeof body.interestRationale === 'string' ? body.interestRationale.trim().slice(0, 4000) : '';

  const interestAiUsed = body.interestAiUsed === true;
  const ifUnmodifiedSince =
    typeof body.ifUnmodifiedSince === 'string' && body.ifUnmodifiedSince.trim()
      ? body.ifUnmodifiedSince.trim()
      : null;

  const existing = await payload.findByID({
    collection: 'posts',
    id,
    draft: true,
    depth: 0,
    overrideAccess: false,
    user,
  });

  if (!existing) {
    return NextResponse.json({ error: 'Fant ikke utkast' }, { status: 404 });
  }

  if (existing._status === 'published') {
    return NextResponse.json({ error: 'Kan ikke score publisert innlegg' }, { status: 403 });
  }

  const updatedAt = typeof existing.updatedAt === 'string' ? existing.updatedAt : null;
  if (ifUnmodifiedSince && updatedAt && ifUnmodifiedSince !== updatedAt) {
    return NextResponse.json(
      { error: 'Utkastet ble endret av noen andre — prøv på nytt.' },
      { status: 409 },
    );
  }

  const scoredAt = new Date().toISOString();
  const reviewPatch: ReviewInterestPatch = {
    interestScore,
    interestRationale,
    interestScoredAt: scoredAt,
    interestAiUsed,
  };

  const mergedReview = {
    ...asReviewRecord(existing.review),
    ...reviewPatch,
  };

  await payload.update({
    collection: 'posts',
    id,
    draft: true,
    depth: 0,
    user,
    overrideAccess: false,
    context: {
      [REVIEW_INTEREST_ONLY_CONTEXT]: true,
    },
    data: {
      review: mergedReview,
    },
  });

  const saved = await payload.findByID({
    collection: 'posts',
    id,
    draft: true,
    depth: 0,
    overrideAccess: false,
    user,
  });

  const savedScore = saved?.review?.interestScore;
  if (typeof savedScore !== 'number' || Math.round(savedScore) !== interestScore) {
    return NextResponse.json({ error: 'CMS lagret ikke interessscore' }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    id,
    interestScore: Math.round(savedScore),
    updatedAt: saved.updatedAt ?? null,
  });
}