import { loadAdminOversiktDraftSummaries } from '@/lib/admin/oversikt/drafts';
import { unavailableDrafts } from '@/lib/admin/oversikt/draft-projection';
import { loadAdminOversiktPersonvernAlerts } from '@/lib/admin/oversikt/personvern';
import { unavailablePersonvern } from '@/lib/admin/oversikt/personvern-projection';
import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';
import { loadAdminOversiktVoteActivity } from '@/lib/admin/oversikt/votes';
import { loadDriftUptimeMonitors } from '@/lib/admin/drift/uptime-monitors';
import { loadSystemHealthGlitchTip } from '@/lib/admin/system-health/glitchtip';
import { loadSystemHealthLocalAi } from '@/lib/admin/system-health/local-ai';
import { loadSystemHealthN8n } from '@/lib/admin/system-health/n8n';
import { loadSystemHealthRybbit } from '@/lib/admin/system-health/rybbit';
import { projectGlitchTip, projectLocalAi, projectN8n, projectRybbit, projectUptime } from '@/lib/admin/oversikt/health-projection';

/** Isolate unexpected upstream errors: one panel must never turn other data into zero. */
async function safeRead<T>(read:()=>Promise<T>,fallback:T):Promise<T>{
  let timeout:ReturnType<typeof setTimeout>|undefined;
  try {
    return await Promise.race([read(),new Promise<T>(resolve=>{timeout=setTimeout(()=>resolve(fallback),12_000);})]);
  } catch { return fallback; } finally { if(timeout!==undefined)clearTimeout(timeout); }
}

export async function loadAdminOversiktPayload():Promise<AdminOversiktPayload>{
  // Use the detailed uptime snapshot once, and the approval queue once in this
  // request. The full Drift/SystemHealth endpoint remains separate and unchanged.
  const [drafts,personvern,votes,n8n,glitchtip,uptime,localAi,rybbit24h,rybbit7d]=await Promise.all([
    safeRead(loadAdminOversiktDraftSummaries,unavailableDrafts()),
    safeRead(loadAdminOversiktPersonvernAlerts,unavailablePersonvern()),
    safeRead(loadAdminOversiktVoteActivity,{status:'unavailable',last24Hours:null,last7Days:null}),
    safeRead(loadSystemHealthN8n,{status:'unavailable'}),
    safeRead(loadSystemHealthGlitchTip,{status:'unavailable'}),
    safeRead(loadDriftUptimeMonitors,{status:'unavailable',message:'Kunne ikke laste oppetid.'}),
    safeRead(loadSystemHealthLocalAi,{status:'unavailable'}),
    safeRead(()=>loadSystemHealthRybbit(24),{status:'unavailable'}),
    safeRead(()=>loadSystemHealthRybbit(168),{status:'unavailable'}),
  ]);
  const updatedAt=new Date().toISOString();
  return {updatedAt,drafts,personvern,votes,health:{updatedAt,n8n:projectN8n(n8n),glitchtip:projectGlitchTip(glitchtip),uptime:projectUptime(uptime),localAi:projectLocalAi(localAi)},rybbit:{last24Hours:projectRybbit(rybbit24h),last7Days:projectRybbit(rybbit7d)}};
}
