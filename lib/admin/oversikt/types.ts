import type { AdminOversiktDrafts } from '@/lib/admin/oversikt/draft-projection';
import type { OverviewGlitchTip, OverviewLocalAi, OverviewN8n, OverviewRybbit, OverviewUptime } from '@/lib/admin/oversikt/health-projection';

export type AdminOversiktVoteActivity = {
  status:'ready'|'unavailable';
  last24Hours:number|null;
  last7Days:number|null;
};
export type AdminOversiktPersonvern = 
  | {status:'ready'|'partial';overdue:number;approaching:number;atLimit:boolean}
  | {status:'unavailable';overdue:null;approaching:null;atLimit:false};

export type AdminOversiktPayload = {
  updatedAt:string;
  drafts:AdminOversiktDrafts;
  health:{
    updatedAt:string;
    n8n:OverviewN8n;
    glitchtip:OverviewGlitchTip;
    uptime:OverviewUptime;
    localAi:OverviewLocalAi;
  };
  rybbit:{last24Hours:OverviewRybbit;last7Days:OverviewRybbit};
  votes:AdminOversiktVoteActivity;
  personvern:AdminOversiktPersonvern;
};
