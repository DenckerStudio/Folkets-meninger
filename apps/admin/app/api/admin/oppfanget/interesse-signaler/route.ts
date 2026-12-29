import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { loadInteresseSignalerForAdmin } from '@/lib/admin/oppfanget/interesse-signaler/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const payload = await loadInteresseSignalerForAdmin();
    return NextResponse.json(payload);
  } catch (error) {
    console.error('interesse-signaler load failed', error);
    return NextResponse.json(
      { error: 'Kunne ikke hente interessesignaler akkurat nå' },
      { status: 500 },
    );
  }
}