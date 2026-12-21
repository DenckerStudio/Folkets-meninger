import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/gate';
import { buildCmsSsoRedirect } from '@/lib/admin/cms-sso-redirect';
import { getServerSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.trim();
  if (!email) {
    return NextResponse.json({ error: 'Mangler e-post på kontoen' }, { status: 400 });
  }

  const redirect = buildCmsSsoRedirect({
    email,
    secret: process.env.FM_CMS_SSO_SECRET,
    cmsUrl: process.env.CMS_URL,
  });

  return new NextResponse(null, {
    status: redirect.status,
    headers: {
      Location: redirect.location,
      'Cache-Control': redirect.cacheControl,
    },
  });
}