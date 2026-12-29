import { NextResponse } from 'next/server';
import { isAdminDatakilderIndeksE2eMode } from '@/lib/admin/datakilder-indeks/e2e-mode';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!isAdminDatakilderIndeksE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Ugyldig JSON' }, { status: 400 });
  }

  const q =
    body && typeof body === 'object' && typeof (body as { q?: unknown }).q === 'string'
      ? (body as { q: string }).q.trim()
      : '';
  if (!q) {
    return NextResponse.json({ error: 'Mangler søkestreng' }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    indexUid: 'fm_tverrsok',
    processingTimeMs: 4,
    hits: [
      {
        id: 'sak:103102',
        title: `E2E-treff for «${q}»`,
        excerpt: 'Eksempel fra mock-API i Playwright.',
      },
    ],
  });
}