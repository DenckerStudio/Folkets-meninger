import { NextResponse } from 'next/server';
import { verifyOpsSecret } from '@/lib/ops-auth';
import { loadOfficialEditorialCandidates } from '@/lib/admin/editorial-insight/load-official-candidates';
import { toOfficialOpportunities } from '@/lib/blog/official-opportunities';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

/** Bounded recent official source candidates; no draft or publishing side effects. */
export async function POST(request: Request) {
  const auth = verifyOpsSecret(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers });

  try {
    const result = toOfficialOpportunities(await loadOfficialEditorialCandidates());
    if (!result.ok) {
      return NextResponse.json({ error: 'Redaksjonelle kilder eller bloggdekning er ikke verifisert.', availability: result.availability },
        { status: 503, headers });
    }
    return NextResponse.json(result, { headers });
  } catch {
    return NextResponse.json({ error: 'Kunne ikke lese redaksjonelle muligheter.' }, { status: 502, headers });
  }
}
