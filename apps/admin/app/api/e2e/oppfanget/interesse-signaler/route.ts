import { NextResponse } from 'next/server';
import { buildOppfangetInteresseE2ePayload } from '@/lib/admin/oppfanget/interesse-signaler/e2e-fixture';
import { isOppfangetInteresseE2eMode } from '@/lib/admin/oppfanget/interesse-signaler/e2e-mode';
import { isResearchTabsE2eMode } from '@/lib/admin/research/tabs-e2e-mode';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isOppfangetInteresseE2eMode() && !isResearchTabsE2eMode()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json(buildOppfangetInteresseE2ePayload());
}