/** Bounded, read-only CMS projection scan. Diagnostics are fixed codes, never
 * exception messages, credentials, URLs, IDs, titles, or CMS rows. */
import type { LinkedBlogCoverageRow } from './official-candidates';
import type { PayloadListResponse } from '@/lib/cms/types';

const CMS_PAGE_SIZE=100;
const CMS_MAX_PAGES=10;
const CMS_FIELDS={
  'select[_status]':'true','select[publishedAt]':'true','select[expiredAt]':'true',
  'select[review][state]':'true','select[relatedSakIds]':'true','select[relatedHoringIds]':'true',
} as const;
export type BlogCoverageReadIssueCode=
  | 'editor_not_configured'|'cms_request_failed'|'pagination_incomplete'|'unexpected_row'
  | 'missing_link_metadata'|'invalid_link_metadata'|'missing_identity_metadata'|'cross_partition_duplicate';
type Partition='published'|'active_drafts'|'expired_drafts';
export type BlogCoverageReadIssue={code:BlogCoverageReadIssueCode;partition?:Partition};
type CoverageResult={ok:true;posts:LinkedBlogCoverageRow[]}|{ok:false;issue:BlogCoverageReadIssue};
type Query=Record<string,string|number|boolean|undefined>;
type ReadPage=(query:Query)=>Promise<PayloadListResponse<LinkedBlogCoverageRow>>;
const fail=(code:BlogCoverageReadIssueCode,partition?:Partition):CoverageResult=>({
  ok:false,issue:{code,...(partition?{partition}:{})},
});

async function readPartition(
  readPage:ReadPage,partition:Partition,includeIdentity:boolean,
):Promise<CoverageResult>{
  const status=partition==='published'?'published':'draft';
  const expired=partition==='published'?undefined:partition==='expired_drafts';
  const posts:LinkedBlogCoverageRow[]=[];
  const ids=new Set<string>();
  let total:number|null=null;
  for(let page=1;page<=CMS_MAX_PAGES;page++){
    let data:PayloadListResponse<LinkedBlogCoverageRow>;
    try{
      data=await readPage({
        depth:0,draft:status==='draft',page,limit:CMS_PAGE_SIZE,sort:'id',
        'where[_status][equals]':status,
        ...(expired===undefined?{}:{'where[expiredAt][exists]':String(expired)}),
        ...CMS_FIELDS,
        ...(includeIdentity?{'select[title]':'true','select[sourceEvent]':'true','select[sources]':'true'}:{}),
      });
    }catch{return fail('cms_request_failed',partition);}
    if(!data||!Array.isArray(data.docs)||data.page!==page||
      !Number.isSafeInteger(data.totalDocs)||data.totalDocs<0||
      !Number.isSafeInteger(data.totalPages)||data.totalPages<1||
      data.totalPages>CMS_MAX_PAGES||data.totalDocs>CMS_PAGE_SIZE*CMS_MAX_PAGES||
      data.totalPages!==Math.max(1,Math.ceil(data.totalDocs/CMS_PAGE_SIZE))||
      data.hasNextPage!==(page<data.totalPages)||(total!==null&&total!==data.totalDocs)||
      data.docs.length!==Math.max(0,Math.min(CMS_PAGE_SIZE,data.totalDocs-(page-1)*CMS_PAGE_SIZE)))
      return fail('pagination_incomplete',partition);
    total=data.totalDocs;
    for(const post of data.docs){
      if(!post?.id||ids.has(String(post.id))||post._status!==status)return fail('unexpected_row',partition);
      if(!Object.hasOwn(post,'relatedSakIds')||!Object.hasOwn(post,'relatedHoringIds'))return fail('missing_link_metadata',partition);
      for(const links of [post.relatedSakIds,post.relatedHoringIds]){
        if(links!=null&&(!Array.isArray(links)||links.some(link=>!link||typeof link.id!=='string')))
          return fail('invalid_link_metadata',partition);
      }
      if(includeIdentity&&(
        typeof post.title!=='string'||!post.title.trim()||
        !Object.hasOwn(post,'sourceEvent')||(post.sourceEvent!==null&&typeof post.sourceEvent!=='string')||
        !Object.hasOwn(post,'sources')||(post.sources!=null&&(!Array.isArray(post.sources)||
          post.sources.some(source=>!source||typeof source.label!=='string'||typeof source.url!=='string')))))
        return fail('missing_identity_metadata',partition);
      ids.add(String(post.id));
      posts.push(expired===false&&post.expiredAt==null?{...post,expiredAt:null}:post);
    }
    if(!data.hasNextPage)return {ok:true,posts};
  }
  return fail('pagination_incomplete',partition);
}

/** All three existing partitions. Same read count/caps, fail closed on any
 * missing identity or incomplete read. No broadening or partial-zero fallback. */
export async function scanOfficialBlogCoverage(readPage:ReadPage,includeIdentity=false):Promise<CoverageResult>{
  const groups=await Promise.all((['published','active_drafts','expired_drafts'] as const).map(
    partition=>readPartition(readPage,partition,includeIdentity)));
  const posts:LinkedBlogCoverageRow[]=[];
  const allIds=new Set<string>();
  for(const group of groups){
    if(!group.ok)return group;
    for(const post of group.posts){
      const id=String(post.id);
      if(allIds.has(id))return fail('cross_partition_duplicate');
      allIds.add(id);posts.push(post);
    }
  }
  return {ok:true,posts};
}

export function describeBlogCoverageIssue(issue:BlogCoverageReadIssue):string {
  const message:Record<BlogCoverageReadIssueCode,string>={
    editor_not_configured:'Redaksjonell lesetilgang til CMS er ikke konfigurert.',
    cms_request_failed:'CMS svarte ikke på en nødvendig lesing.',
    pagination_incomplete:'CMS-listen kunne ikke leses fullstendig eller konsistent.',
    unexpected_row:'CMS returnerte uventede eller dupliserte rader.',
    missing_link_metadata:'CMS mangler nødvendige felter for kobling til saker og høringer.',
    invalid_link_metadata:'CMS har ugyldige koblingsfelter for saker eller høringer.',
    missing_identity_metadata:'CMS mangler verifiserbare tittel-, kildereferanse- eller hendelsesfelter.',
    cross_partition_duplicate:'Et innlegg forekom i flere statuslister under kontrollen.',
  };
  const part=issue.partition==='published'?'publiserte innlegg':issue.partition==='active_drafts'?'aktive utkast':issue.partition==='expired_drafts'?'utløpte utkast':null;
  return message[issue.code]+(part?' Berørt del: '+part+'.':'');
}
