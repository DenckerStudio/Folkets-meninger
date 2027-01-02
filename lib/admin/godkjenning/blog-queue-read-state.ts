import type { EditorialQueueReadIssue } from '@/lib/admin/redaksjonspult/fetch-queue';
import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';

export type BlogQueueReadState='verified'|'partial'|'unavailable';

export function isBlogOnlyQueue(types:readonly EditorialQueueContentType[]|null|undefined):boolean {
  return Boolean(types?.length&&types.every(type=>type==='blogginnlegg'||type==='om-folkets-meninger'));
}

/** Only the requested blog content types should determine blog availability.
 * A bounded/capped or unverified query is never a verified empty result. */
export function resolveBlogQueueReadState(issues:readonly EditorialQueueReadIssue[],types:readonly EditorialQueueContentType[]):BlogQueueReadState {
  const scoped=issues.filter(issue=>issue.types.some(type=>types.includes(type)));
  if(scoped.some(issue=>issue.reason==='unavailable'))return 'unavailable';
  return scoped.length?'partial':'verified';
}
export function parseBlogQueueReadState(value:unknown):BlogQueueReadState {
  return value==='verified'||value==='partial'||value==='unavailable'?value:'partial';
}
