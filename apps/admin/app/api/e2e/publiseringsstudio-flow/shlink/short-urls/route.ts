import { NextResponse } from 'next/server';
import { assertPublishingStudioFlowE2eApi } from '@/lib/admin/publishing-studio/e2e-flow-guard';
import { DEFAULT_SHLINK_BASE_URL } from '@/lib/admin/shlink/defaults';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const denied = assertPublishingStudioFlowE2eApi();
  if (denied) return denied;

  let longUrl = '';
  try {
    const json = (await request.json()) as { longUrl?: string };
    longUrl = json.longUrl?.trim() ?? '';
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  if (!longUrl) {
    return NextResponse.json({ error: 'Mangler longUrl' }, { status: 400 });
  }

  return NextResponse.json(
    {
      shortCode: 'e2e-flow',
      shortUrl: `${DEFAULT_SHLINK_BASE_URL}/e2e-flow`,
      longUrl,
      dateCreated: '2026-12-27T12:00:00.000Z',
      tags: ['e2e'],
      visitCount: 0,
    },
    { status: 201 },
  );
}