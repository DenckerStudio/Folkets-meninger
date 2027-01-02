import type {PayloadListResponse,PayloadPost} from '@/lib/cms/types';

/** Validate the selected first page, not the whole corpus. A full page may
 * legitimately be capped and is signalled separately by the queue reader. */
export function validBlogReviewFirstPage(data:PayloadListResponse<PayloadPost>,limit:number,reviewStates:string):boolean {
  if(!Number.isSafeInteger(limit)||limit<1||!data||!Array.isArray(data.docs)||data.page!==1||!Number.isSafeInteger(data.totalDocs)||data.totalDocs<0||
    !Number.isSafeInteger(data.totalPages)||data.totalPages<0||
    (data.totalPages!==Math.max(1,Math.ceil(data.totalDocs/limit))&&!(data.totalDocs===0&&data.totalPages===0))||
    data.hasNextPage!==(data.totalPages>1)||data.docs.length!==Math.min(limit,data.totalDocs))return false;
  const allowed=new Set(reviewStates.split(','));
  const ids=new Set<string>();
  return data.docs.every(doc=>{
    if(!doc?.id||ids.has(String(doc.id))||doc._status!=='draft'||doc.expiredAt!=null||
      !doc.review?.state||!allowed.has(doc.review.state))return false;
    ids.add(String(doc.id));return true;
  });
}
