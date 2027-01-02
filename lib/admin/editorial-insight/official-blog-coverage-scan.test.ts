import assert from 'node:assert/strict';
import type {PayloadListResponse} from '@/lib/cms/types';
import type {LinkedBlogCoverageRow} from './official-candidates';
import {scanOfficialBlogCoverage,describeBlogCoverageIssue} from './official-blog-coverage-scan';

type Query=Record<string,string|number|boolean|undefined>;
const published=(n:number):LinkedBlogCoverageRow=>({id:String(n),_status:'published',publishedAt:'2027-01-01T00:00:00Z',expiredAt:null,
  review:{state:'godkjent'},relatedSakIds:[],relatedHoringIds:[],title:'Synthetic fixture',sourceEvent:null,sources:[]});
const draft=(n:number,expired:boolean):LinkedBlogCoverageRow=>({...published(n),_status:'draft',publishedAt:null,
  expiredAt:expired?'2027-01-02T02:00:53Z':null,review:{state:expired?'ny':'godkjent'}});
const part=(q:Query)=>q['where[_status][equals]']==='published'?'published':q['where[expiredAt][exists]']==='true'?'expired':'active';
const fixtures={published:Array.from({length:33},(_,i)=>published(i+1)),active:Array.from({length:10},(_,i)=>draft(i+34,false)),
  expired:Array.from({length:130},(_,i)=>draft(i+44,true))};
function response(q:Query,rows:LinkedBlogCoverageRow[]):PayloadListResponse<LinkedBlogCoverageRow>{
  const page=Number(q.page),limit=Number(q.limit),pages=Math.max(1,Math.ceil(rows.length/limit));
  return {docs:rows.slice((page-1)*limit,page*limit),totalDocs:rows.length,limit,totalPages:pages,page,
    pagingCounter:(page-1)*limit+1,hasPrevPage:page>1,hasNextPage:page<pages,prevPage:page>1?page-1:null,nextPage:page<pages?page+1:null};
}
const defaultFetch=(q:Query)=>Promise.resolve(response(q,fixtures[part(q)]));
async function main(){
  const queries:Query[]=[];
  const good=await scanOfficialBlogCoverage(async q=>{queries.push(q);return defaultFetch(q);},true);
  assert.ok(good.ok);assert.equal(good.posts.length,173);
  assert.equal(queries.length,4);
  for(const q of queries){assert.equal(q.limit,100);assert.equal(q.depth,0);assert.equal(q.sort,'id');assert.equal(q['select[sourceEvent]'],'true');assert.equal(q['select[sources]'],'true');}
  const noIdentity=await scanOfficialBlogCoverage(async q=>{
    assert.equal(q['select[sourceEvent]'],undefined);
    return defaultFetch(q);
  });
  assert.ok(noIdentity.ok);
  const checks:Array<[string,Parameters<typeof scanOfficialBlogCoverage>[0],string]>=[
    ['cms_request_failed',async q=>{if(part(q)==='active')throw new Error('SECRET private record');return defaultFetch(q);},'active_drafts'],
    ['pagination_incomplete',async q=>part(q)==='expired'&&q.page===2?{...await defaultFetch(q),totalDocs:131}:defaultFetch(q),'expired_drafts'],
    ['pagination_incomplete',async q=>part(q)==='active'?{...response(q,[]),totalPages:0}:defaultFetch(q),'active_drafts'],
    ['missing_identity_metadata',async q=>part(q)==='active'?response(q,[{...draft(1234,false),sourceEvent:undefined}]):defaultFetch(q),'active_drafts'],
    ['missing_link_metadata',async q=>{if(part(q)!=='active')return defaultFetch(q);const row=draft(1234,false);delete row.relatedSakIds;return response(q,[row]);},'active_drafts'],
    ['invalid_link_metadata',async q=>part(q)==='published'?response(q,[{...published(1234),relatedHoringIds:[{id:42 as unknown as string}]}]):defaultFetch(q),'published'],
    ['unexpected_row',async q=>part(q)==='active'?response(q,[published(1234)]):defaultFetch(q),'active_drafts'],
    ['unexpected_row',async q=>part(q)==='active'?response(q,[draft(1234,false),draft(1234,false)]):defaultFetch(q),'active_drafts'],
  ];
  for(const [code,fetcher,partition] of checks){
    const result=await scanOfficialBlogCoverage(fetcher,true);
    assert.equal(result.ok,false);
    if(result.ok)throw new Error('unexpected success');
    assert.equal(result.issue.code,code);assert.equal(result.issue.partition,partition);
    const diagnostic=JSON.stringify(result);assert.doesNotMatch(diagnostic,/SECRET|1234|Synthetic fixture/);
    assert.doesNotMatch(describeBlogCoverageIssue(result.issue),/SECRET|1234|Synthetic fixture/);
  }
  const overlap=await scanOfficialBlogCoverage(async q=>part(q)==='active'?response(q,[draft(1,false)]):defaultFetch(q),true);
  assert.deepEqual(overlap,{ok:false,issue:{code:'cross_partition_duplicate'}});
  const zero=await scanOfficialBlogCoverage(q=>Promise.resolve(response(q,[])),true);
  assert.deepEqual(zero,{ok:true,posts:[]});
  console.log('Official blog coverage diagnostics: full 33/10/130 synthetic partitions, strict checks, redacted reasons, no partial-zero fallback passed.');
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
