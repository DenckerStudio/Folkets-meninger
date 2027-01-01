import { z } from 'zod';
import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';
import { EDITORIAL_QUEUE_CONTENT_TYPES } from '@/lib/admin/redaksjonspult/types';

const count=z.number().int().nonnegative().safe();
const timestamp=z.string().refine(value=>Number.isFinite(Date.parse(value)));
const bucket=z.object({
  bucketId:z.enum([...EDITORIAL_QUEUE_CONTENT_TYPES,'oversettelser','ord-vs-handling']),
  label:z.string().min(1).max(100),
  pendingCount:count.nullable(),
  readStatus:z.enum(['loaded','capped','partial','unavailable','exact']),
  nextHref:z.string().max(2000).nullable(),
  openAction:z.enum(['neste','innboks']),
}).refine(row=>(row.readStatus==='unavailable')===(row.pendingCount===null));
const drafts=z.object({status:z.enum(['loaded','partial','unavailable']),totalLoaded:count.nullable(),items:z.array(bucket).max(12)})
  .refine(data=>new Set(data.items.map(row=>row.bucketId)).size===data.items.length&&
    (data.status==='unavailable'?(data.totalLoaded===null&&data.items.length===0):
      data.items.length>0&&data.totalLoaded!==null&&data.items.some(row=>row.pendingCount!==null)&&data.totalLoaded===data.items.reduce((sum,row)=>sum+(row.pendingCount??0),0)));
const unavailable=z.object({status:z.literal('unavailable')});
const notConfigured=z.object({status:z.literal('not_configured')});
const uptime=z.union([unavailable,notConfigured,z.object({status:z.literal('ready'),statusPageLinked:z.boolean(),total:count,up:count,down:count,other:count})
  .refine(value=>value.up+value.down+value.other===value.total&&(value.statusPageLinked||value.total===0))]);
const n8n=z.union([unavailable,notConfigured,z.object({status:z.enum(['empty_scope','incomplete_scope'])}),z.object({status:z.literal('ready'),failedLast24Hours:count,failedCountCapped:z.boolean()})]);
const glitchtip=z.union([unavailable,notConfigured,z.object({status:z.literal('ready'),unresolvedIssues:count,unresolvedCountCapped:z.boolean()})]);
const localAi=z.union([unavailable,notConfigured,z.object({status:z.literal('ready'),modelAvailable:z.boolean()})]);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rybbit=z.union([unavailable,notConfigured,z.object({status:z.literal('ready'),pageviews:count,sessions:count,users:count,dateRange:z.object({startDate:day,endDate:day}).refine(value=>value.startDate<=value.endDate)})]);
const votes=z.object({status:z.enum(['ready','unavailable']),last24Hours:count.nullable(),last7Days:count.nullable()})
  .refine(value=>(value.status==='unavailable')===(value.last24Hours===null&&value.last7Days===null));
const personvern=z.union([z.object({status:z.literal('unavailable'),overdue:z.null(),approaching:z.null(),atLimit:z.literal(false)}),
  z.object({status:z.enum(['ready','partial']),overdue:count,approaching:count,atLimit:z.boolean()}).refine(value=>!value.atLimit||value.status==='partial')]);
const schema=z.object({updatedAt:timestamp,drafts,health:z.object({updatedAt:timestamp,n8n,glitchtip,uptime,localAi}),rybbit:z.object({last24Hours:rybbit,last7Days:rybbit}),votes,personvern});

/** Unknown shape/old contract is a load failure, not zero or NaN. Extra fields
 * including old raw previews are stripped from the client state. */
export function parseAdminOversiktPayload(raw:unknown):AdminOversiktPayload|null {
  const result=schema.safeParse(raw);
  return result.success?result.data:null;
}
