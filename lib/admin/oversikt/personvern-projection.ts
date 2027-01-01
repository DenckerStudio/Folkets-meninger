import { isPersonvernDeadlineApproaching, isPersonvernResponseOverdue, personvernDaysUntilDeadline } from '@/lib/admin/site-feedback/personvern-deadline';
import type { AdminOversiktPersonvern } from '@/lib/admin/oversikt/types';
export const PERSONVERN_OVERVIEW_LIMIT=40;
export const unavailablePersonvern=():AdminOversiktPersonvern=>({status:'unavailable',overdue:null,approaching:null,atLimit:false});

/** Aggregate only. No private feedback identifiers, dates, names or message bodies leave the server. */
export function projectPersonvern(rows:readonly {created_at:unknown;status:unknown}[],now:Date):AdminOversiktPersonvern {
  if (!Array.isArray(rows)||rows.length>PERSONVERN_OVERVIEW_LIMIT) return unavailablePersonvern();
  let overdue=0,approaching=0,invalid=false;
  for(const row of rows) {
    if (!row||typeof row.created_at!=='string'||!['ny','lest'].includes(String(row.status))||!Number.isFinite(Date.parse(row.created_at))||Date.parse(row.created_at)>now.getTime()||personvernDaysUntilDeadline(row.created_at,now)===null) {invalid=true;continue;}
    if(isPersonvernResponseOverdue(row.created_at,now,false)) overdue++;
    else if(isPersonvernDeadlineApproaching(row.created_at,now,false)) approaching++;
  }
  const atLimit=rows.length>=PERSONVERN_OVERVIEW_LIMIT;
  return {status:atLimit||invalid?'partial':'ready',overdue,approaching,atLimit};
}
