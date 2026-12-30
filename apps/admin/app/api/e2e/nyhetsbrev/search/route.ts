import { NextResponse } from 'next/server';
import { notFound } from 'next/navigation';
import { isAdminNyhetsbrevE2eMode } from '@/lib/admin/nyhetsbrev/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminNyhetsbrevE2eMode()) {
    notFound();
  }
  return NextResponse.json({
    results: [
      {
        id: 'sak:e2e-sak',
        title: 'E2E sak fra søk',
        url: 'https://www.folkets-meninger.no/dashboard/sak/e2e-sak',
        kind: 'sak',
      },
    ],
  });
}