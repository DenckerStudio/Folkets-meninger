import { NextResponse } from 'next/server';
import { loadAppFutureSections } from '@/lib/appens-fremtid/read-state';
import { isChangelogPublished } from '@/lib/appens-fremtid/changelog';
import { listAppRoadmapItems, listPublicAppChangelogEntries } from '@/lib/admin/app-future';
import { listVotingAppSuggestions } from '@/lib/admin/suggestions';
import { getServerSupabase } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Du må være logget inn' }, { status: 401 });
  }

  const payload=await loadAppFutureSections({
    suggestions:()=>listVotingAppSuggestions(user.id,{requireAvailable:true}),
    changelog:async()=> (await listPublicAppChangelogEntries({requireAvailable:true})).filter(isChangelogPublished),
    roadmap:()=>listAppRoadmapItems({requireAvailable:true}),
  });
  const unavailable=Object.entries(payload.availability).filter(([,status])=>status==='unavailable').map(([section])=>section);
  if (unavailable.length > 0) {
    console.error('[appens-fremtid] section reads unavailable:', unavailable.join(', '));
  }
  if (unavailable.length === 3) {
    return NextResponse.json({...payload,error:'Kunne ikke laste Appens fremtid.'},{status:503});
  }
  return NextResponse.json(payload);
}
