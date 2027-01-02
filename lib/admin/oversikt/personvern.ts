import { logPostgrestError } from '@/lib/admin/postgrest-error';
import { PERSONVERN_OVERVIEW_LIMIT, projectPersonvern, unavailablePersonvern } from '@/lib/admin/oversikt/personvern-projection';
import type { AdminOversiktPersonvern } from '@/lib/admin/oversikt/types';
import { getServiceSupabase } from '@/lib/supabase';

export async function loadAdminOversiktPersonvernAlerts():Promise<AdminOversiktPersonvern> {
  if(!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return unavailablePersonvern();
  const service=getServiceSupabase();
  const {data,error}=await service.from('site_feedback')
    .select('created_at,status')
    .eq('category','personvern').in('status',['ny','lest'])
    .order('created_at',{ascending:true}).order('id',{ascending:true})
    .limit(PERSONVERN_OVERVIEW_LIMIT);
  if(error||!Array.isArray(data)) {
    if(error)logPostgrestError('[admin/oversikt] personvern',error);
    return unavailablePersonvern();
  }
  return projectPersonvern(data,new Date());
}
