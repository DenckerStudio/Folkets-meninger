import { adminHubRoutes, godkjenningHref, type GodkjenningInboxType } from '@/lib/admin/hub-routes';
import { editorialQueueItemNeedsOwnerApproval } from '@/lib/admin/godkjenning/queue-approval';
import { EDITORIAL_CONTENT_TYPE_LABELS, EDITORIAL_QUEUE_CONTENT_TYPES, type EditorialQueueContentType, type EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import type { EditorialQueueReadIssue } from '@/lib/admin/redaksjonspult/fetch-queue';

export type GodkjenningPendingBucketId = EditorialQueueContentType | 'oversettelser' | 'ord-vs-handling';
export type BucketReadStatus = 'loaded' | 'capped' | 'partial' | 'unavailable' | 'exact';
export type GodkjenningPendingBucket = {
  bucketId: GodkjenningPendingBucketId;
  label: string;
  /** Loaded snapshot count; null means no verified number, not zero. */
  pendingCount: number | null;
  readStatus: BucketReadStatus;
  nextHref: string | null;
  openAction: 'neste' | 'innboks';
};
export type AdminOversiktDrafts = {
  status: 'loaded' | 'partial' | 'unavailable';
  /** Sum of displayed loaded/exact counts, never a complete queue total. */
  totalLoaded: number | null;
  items: GodkjenningPendingBucket[];
};
export const unavailableDrafts = (): AdminOversiktDrafts => ({status:'unavailable',totalLoaded:null,items:[]});

function godkjenningTypeForBucket(contentType: EditorialQueueContentType): GodkjenningInboxType {
  switch (contentType) {
    case 'oversettelse': return 'oversettelser';
    case 'blogginnlegg': case 'om-folkets-meninger': case 'debattutkast': return 'blogg-redaksjon';
    case 'sak-utkast': case 'avstemningsutkast': return 'saker-avstemninger';
    case 'sammendrag': return 'sammendrag';
    case 'vekkerklokke-rapport': return 'vekkerklokke-rapport';
    case 'innspill-forslag': return 'innspill-forslag';
    case 'some-utkast': case 'nyhetsbrev-utkast': return 'publisering';
    default: { const unreachable: never = contentType; return unreachable; }
  }
}

export function projectAdminDrafts(queueItems: readonly EditorialQueueItem[], issues: readonly EditorialQueueReadIssue[], ordCount:number|null): AdminOversiktDrafts {
  const pendingQueue = queueItems.filter(editorialQueueItemNeedsOwnerApproval);
  const items: GodkjenningPendingBucket[] = EDITORIAL_QUEUE_CONTENT_TYPES.map(contentType => {
    const rows = pendingQueue.filter(item=>item.contentType===contentType);
    const next = [...rows].sort((a,b)=>b.priority-a.priority || b.updatedAt.localeCompare(a.updatedAt))[0];
    const sourceIssues = issues.filter(issue=>issue.types.includes(contentType));
    const unavailable = sourceIssues.some(issue=>issue.reason==='unavailable');
    const unverified = sourceIssues.some(issue=>issue.reason==='unverified');
    const capped = sourceIssues.some(issue=>issue.reason==='capped');
    const readStatus: BucketReadStatus = unavailable ? (rows.length ? 'partial' : 'unavailable') : unverified ? 'partial' : capped ? 'capped' : 'loaded';
    return {
      bucketId:contentType==='oversettelse'?'oversettelser':contentType,
      label:EDITORIAL_CONTENT_TYPE_LABELS[contentType],
      pendingCount:readStatus==='unavailable'?null:rows.length,
      readStatus,
      nextHref:next?.reviewHref ?? (rows.length ? godkjenningHref(godkjenningTypeForBucket(contentType)) : null),
      openAction:'neste',
    };
  });
  const validOrd=typeof ordCount==='number'&&Number.isSafeInteger(ordCount)&&ordCount>=0 ? ordCount:null;
  items.push({bucketId:'ord-vs-handling',label:'Ord vs. handling',pendingCount:validOrd,readStatus:validOrd===null?'unavailable':'exact',nextHref:validOrd!==null&&validOrd>0?adminHubRoutes.innhold.ordVsHandling:null,openAction:'innboks'});
  const known=items.filter(item=>item.pendingCount!==null);
  if(!known.length) return unavailableDrafts();
  return { status:items.some(item=>['partial','capped','unavailable'].includes(item.readStatus))?'partial':'loaded',
    totalLoaded:known.reduce((total,item)=>total+(item.pendingCount??0),0),items };
}
