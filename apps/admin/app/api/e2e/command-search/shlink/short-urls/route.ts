import { NextResponse } from 'next/server';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';
import { DEFAULT_SHLINK_BASE_URL } from '@/lib/admin/shlink/defaults';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  return NextResponse.json({
    configured: true,
    baseUrl: DEFAULT_SHLINK_BASE_URL,
    shortUrls: [
      {
        shortCode: 'e2e-test',
        shortUrl: `${DEFAULT_SHLINK_BASE_URL}/e2e-test`,
        longUrl: 'https://www.folkets-meninger.no/',
        dateCreated: '2026-01-01T12:00:00.000Z',
        tags: ['e2e'],
        visitCount: 3,
      },
    ],
  });
}