import type { DriftUptimePayload } from '@/lib/admin/drift/types';
import type { SystemHealthGlitchTip, SystemHealthLocalAi, SystemHealthN8n, SystemHealthRybbit } from '@/lib/admin/system-health/types';

type Unavailable={status:'unavailable'}|{status:'not_configured'};
export type OverviewUptime=Unavailable|{status:'ready';statusPageLinked:boolean;total:number;up:number;down:number;other:number};
export type OverviewN8n=Unavailable|{status:'empty_scope'|'incomplete_scope'}|{status:'ready';failedLast24Hours:number;failedCountCapped:boolean};
export type OverviewGlitchTip=Unavailable|{status:'ready';unresolvedIssues:number;unresolvedCountCapped:boolean};
export type OverviewLocalAi=Unavailable|{status:'ready';modelAvailable:boolean};
export type OverviewRybbit=Unavailable|{status:'ready';pageviews:number;sessions:number;users:number;dateRange:{startDate:string;endDate:string}};

export const validCount=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;

/** Explicit aggregate-only projections: no monitor IDs/history, execution IDs,
 * private URLs, model names, or unrelated health records enter dashboard JSON. */
export function projectUptime(value:DriftUptimePayload):OverviewUptime {
  if(value.status!=='ready') return {status:value.status};
  if(!Array.isArray(value.monitors)||typeof value.statusPageLinked!=='boolean'||value.monitors.some(row=>!row||typeof row.id!=='string'||!row.id||!['up','down','pending','maintenance','unknown'].includes(row.status))||new Set(value.monitors.map(row=>row.id)).size!==value.monitors.length)return {status:'unavailable'};
  if(!value.statusPageLinked)return {status:'ready',statusPageLinked:false,total:0,up:0,down:0,other:0};
  const total=value.monitors.length;
  const up=value.monitors.filter(row=>row.status==='up').length;
  const down=value.monitors.filter(row=>row.status==='down').length;
  return {status:'ready',statusPageLinked:true,total,up,down,other:total-up-down};
}
export function projectN8n(value:SystemHealthN8n):OverviewN8n {
  if(value.status!=='ready')return {status:value.status};
  return validCount(value.failedLast24Hours)&&typeof value.failedCountCapped==='boolean'?
    {status:'ready',failedLast24Hours:value.failedLast24Hours,failedCountCapped:value.failedCountCapped}:{status:'unavailable'};
}
export function projectGlitchTip(value:SystemHealthGlitchTip):OverviewGlitchTip {
  if(value.status!=='ready')return {status:value.status};
  return validCount(value.unresolvedIssues)&&typeof value.unresolvedCountCapped==='boolean'?
    {status:'ready',unresolvedIssues:value.unresolvedIssues,unresolvedCountCapped:value.unresolvedCountCapped}:{status:'unavailable'};
}
export function projectLocalAi(value:SystemHealthLocalAi):OverviewLocalAi {
  if(value.status!=='ready')return {status:value.status};
  return typeof value.modelAvailable==='boolean'?{status:'ready',modelAvailable:value.modelAvailable}:{status:'unavailable'};
}
export function projectRybbit(value:SystemHealthRybbit):OverviewRybbit {
  if(value.status!=='ready')return {status:value.status};
  const range=value.dateRange;
  return [value.pageviews,value.sessions,value.users].every(validCount)&&range&&/^\d{4}-\d{2}-\d{2}$/.test(range.startDate)&&/^\d{4}-\d{2}-\d{2}$/.test(range.endDate)&&range.startDate<=range.endDate?{status:'ready',pageviews:value.pageviews,sessions:value.sessions,users:value.users,dateRange:{startDate:range.startDate,endDate:range.endDate}}:{status:'unavailable'};
}
