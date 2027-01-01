import assert from 'node:assert/strict';
import { projectAdminDrafts, unavailableDrafts } from './draft-projection';
import { projectPersonvern, unavailablePersonvern, PERSONVERN_OVERVIEW_LIMIT } from './personvern-projection';
import { projectGlitchTip, projectLocalAi, projectN8n, projectRybbit, projectUptime } from './health-projection';
import { parseAdminOversiktPayload } from './payload-schema';
import { EDITORIAL_QUEUE_CONTENT_TYPES, type EditorialQueueItem } from '@/lib/admin/redaksjonspult/types';
import { mockAdminOversikt } from '../../../e2e/fixtures/admin-oversikt-mocks';
import { countPendingEditorialQueueItems } from '@/lib/admin/godkjenning/pending-count-queue';

const date='2027-01-01T12:00:00Z';
const item=(partial:Partial<EditorialQueueItem>):EditorialQueueItem=>({
  key:'sammendrag:synthetic',contentType:'sammendrag',contentId:'synthetic',title:'PRIVAT SYNTETISK MELDING',ingress:'PRIVAT SYNTETISK INGRESS',status:'ny',statusLabel:'Ny',updatedAt:date,calendarAt:date,sourceCount:0,factReceiptReadiness:'mangler',priority:1,reviewHref:'/dashboard/admin/godkjenning?item=sammendrag:synthetic',hint:'PRIVAT SYNTETISK NOTAT',...partial,
});
const rows=[
 item({key:'sammendrag:one',priority:1}),
 item({key:'sammendrag:two',priority:5,reviewHref:'/dashboard/admin/godkjenning?item=sammendrag:two'}),
 item({key:'innspill-forslag:synthetic',contentType:'innspill-forslag',reviewHref:'/dashboard/admin/godkjenning?item=innspill-forslag:synthetic'}),
 item({key:'blogginnlegg:reject',contentType:'blogginnlegg',status:'avvist'}),
 item({key:'blogginnlegg:unsubmitted',contentType:'blogginnlegg',status:'utkast'}),
 item({key:'oversettelse:archive',contentType:'oversettelse',status:'utløpt'}),
];
const snapshot=projectAdminDrafts(rows,[{types:['sammendrag'],reason:'capped'},{types:['innspill-forslag'],reason:'unavailable'},{types:['blogginnlegg'],reason:'unavailable'}],0);
assert.equal(snapshot.status,'partial');
assert.equal(snapshot.totalLoaded,countPendingEditorialQueueItems(rows));
const bucket=(id:string)=>snapshot.items.find(i=>i.bucketId===id)!;
assert.equal(bucket('sammendrag').pendingCount,2);
assert.equal(bucket('sammendrag').readStatus,'capped');
assert.equal(bucket('sammendrag').nextHref,'/dashboard/admin/godkjenning?item=sammendrag:two');
assert.equal(bucket('innspill-forslag').pendingCount,1);
assert.equal(bucket('innspill-forslag').readStatus,'partial');
assert.equal(bucket('blogginnlegg').pendingCount,null);
assert.equal(bucket('blogginnlegg').readStatus,'unavailable');
assert.equal(bucket('oversettelser').pendingCount,0);
assert.equal(bucket('oversettelser').readStatus,'loaded');
assert.equal(bucket('ord-vs-handling').readStatus,'exact');
assert.doesNotMatch(JSON.stringify(snapshot),/PRIVAT SYNTETISK|nextTitle|ingress|hint/);
assert.deepEqual(projectAdminDrafts([],EDITORIAL_QUEUE_CONTENT_TYPES.map(type=>({types:[type],reason:'unavailable'})),null),unavailableDrafts());
assert.equal(projectAdminDrafts([],[],null).items.find(i=>i.bucketId==='ord-vs-handling')?.pendingCount,null);

const today=new Date(date);
assert.deepEqual(projectPersonvern([],today),{status:'ready',overdue:0,approaching:0,atLimit:false});
assert.deepEqual(projectPersonvern([{created_at:'2026-11-01T12:00:00Z',status:'ny'},{created_at:'2026-12-05T12:00:00Z',status:'lest'},{created_at:'2026-12-31T12:00:00Z',status:'ny'}],today),{status:'ready',overdue:1,approaching:1,atLimit:false});
assert.equal(projectPersonvern([{created_at:'invalid',status:'ny'}],today).status,'partial');
assert.equal(projectPersonvern([{created_at:'2028-01-01T00:00:00Z',status:'ny'}],today).status,'partial');
assert.equal(projectPersonvern(Array(PERSONVERN_OVERVIEW_LIMIT).fill({created_at:'2026-11-01T12:00:00Z',status:'ny'}),today).status,'partial');
assert.deepEqual(projectPersonvern(Array(PERSONVERN_OVERVIEW_LIMIT+1).fill({created_at:date,status:'ny'}),today),unavailablePersonvern());

const monitors=[
 {id:'1',name:'private',status:'up' as const,pingMs:1,historyHref:'https://private.example/1'},
 {id:'2',name:'private',status:'pending' as const,pingMs:null,historyHref:null},
 {id:'3',name:'private',status:'maintenance' as const,pingMs:null,historyHref:null},
 {id:'4',name:'private',status:'unknown' as const,pingMs:null,historyHref:null},
 {id:'5',name:'private',status:'down' as const,pingMs:null,historyHref:null},
];
const uptime=projectUptime({status:'ready',adminUrl:'https://private.example',statusPageLinked:true,monitors});
assert.deepEqual(uptime,{status:'ready',statusPageLinked:true,total:5,up:1,down:1,other:3});
assert.doesNotMatch(JSON.stringify(uptime),/private|historyHref|pingMs/);
assert.deepEqual(projectUptime({status:'ready',adminUrl:'https://private.example',statusPageLinked:true,monitors:[monitors[0],monitors[0]]}),{status:'unavailable'});
assert.deepEqual(projectUptime({status:'ready',adminUrl:'https://private.example',statusPageLinked:false,monitors}),{status:'ready',statusPageLinked:false,total:0,up:0,down:0,other:0});
assert.deepEqual(projectN8n({status:'ready',adminUrl:'https://private.example',failedLast24Hours:0,failedCountCapped:true,recentRuns:[]}),{status:'ready',failedLast24Hours:0,failedCountCapped:true});
assert.deepEqual(projectN8n({status:'incomplete_scope'}),{status:'incomplete_scope'});
assert.deepEqual(projectGlitchTip({status:'ready',adminUrl:'https://private.example',unresolvedIssues:300,unresolvedCountCapped:true}),{status:'ready',unresolvedIssues:300,unresolvedCountCapped:true});
assert.deepEqual(projectGlitchTip({status:'ready',adminUrl:'https://private.example',unresolvedIssues:NaN,unresolvedCountCapped:false}),{status:'unavailable'});
assert.deepEqual(projectLocalAi({status:'ready',model:'private',modelAvailable:true,summary:'private'}),{status:'ready',modelAvailable:true});
assert.deepEqual(projectRybbit({status:'ready',adminUrl:'https://private.example',periodHours:24,sessions:0,pageviews:0,users:0,dateRange:{startDate:'2026-12-31',endDate:'2027-01-01'}}),{status:'ready',sessions:0,pageviews:0,users:0,dateRange:{startDate:'2026-12-31',endDate:'2027-01-01'}});

const parsed=parseAdminOversiktPayload({...mockAdminOversikt,drafts:{...mockAdminOversikt.drafts,items:mockAdminOversikt.drafts.items.map(row=>({...row,nextTitle:'PRIVAT SYNTETISK MELDING'}))}});
assert.ok(parsed);
assert.deepEqual(parsed,mockAdminOversikt);
assert.doesNotMatch(JSON.stringify(parsed),/PRIVAT SYNTETISK|nextTitle/);
assert.equal(parseAdminOversiktPayload({...mockAdminOversikt,drafts:{...mockAdminOversikt.drafts,totalLoaded:null}}),null);
assert.equal(parseAdminOversiktPayload({...mockAdminOversikt,drafts:{...mockAdminOversikt.drafts,totalLoaded:90}}),null);
assert.equal(parseAdminOversiktPayload({...mockAdminOversikt,health:{...mockAdminOversikt.health,uptime:{status:'ready',statusPageLinked:true,total:5,up:5,down:1,other:0}}}),null);
assert.equal(parseAdminOversiktPayload({...mockAdminOversikt,personvern:{status:'ready',overdue:0,approaching:0,atLimit:true}}),null);
console.log('admin overview projections: ok');
