import { NextResponse } from 'next/server';
import {
  legacyMinSidePathRedirect,
  minSideLegacyStemmePlusSettingsHref,
  resolveMinSideSettingsSection,
} from '@/lib/min-side/settings';
import { routes } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (process.env.FM_MIN_SIDE_PAUSE_E2E !== '1') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const base = routes.minSide;
  return NextResponse.json({
    resolvedStemmePlusSection: resolveMinSideSettingsSection('stemme-plus'),
    legacyStemmePlusHref: minSideLegacyStemmePlusSettingsHref(),
    legacyPathStemmePlus: legacyMinSidePathRedirect(`${base}/stemme-plus`),
    legacyPathNokler: legacyMinSidePathRedirect(`${base}/nokler`),
  });
}
