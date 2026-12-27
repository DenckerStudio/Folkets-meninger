import { NextResponse } from 'next/server';
import { isHenvendelserE2eMode } from '@/lib/admin/henvendelser/e2e-mode';
import { e2eResetHenvendelserStore } from '@/lib/admin/henvendelser/e2e-store';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (!isHenvendelserE2eMode()) {
    return NextResponse.json({ error: 'Ikke tilgjengelig' }, { status: 404 });
  }
  e2eResetHenvendelserStore();
  return NextResponse.json({ ok: true });
}