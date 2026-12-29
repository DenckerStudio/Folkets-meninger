import { NextResponse } from 'next/server';
import { adminDatakilderIndeksE2eEmbedQueue } from '@/lib/admin/datakilder-indeks/e2e-fixtures';
import { isAdminDatakilderIndeksE2eMode } from '@/lib/admin/datakilder-indeks/e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isAdminDatakilderIndeksE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(adminDatakilderIndeksE2eEmbedQueue);
}