import { NextResponse } from 'next/server';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminCommandSearchE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  return NextResponse.json({
    configured: true,
    baseUrl: 'https://lenke.heyklever.app',
    shortUrls: [
      {
        shortCode: 'e2e-test',
        shortUrl: 'https://lenke.heyklever.app/e2e-test',
        longUrl: 'https://www.folkets-meninger.no/',
        dateCreated: '2026-01-01T12:00:00.000Z',
        tags: ['e2e'],
        visitCount: 3,
      },
    ],
  });
}