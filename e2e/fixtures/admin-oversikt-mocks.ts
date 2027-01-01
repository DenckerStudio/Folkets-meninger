import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';
import type { AdminRecommendationsLoadResult } from '@/lib/admin/analytics/recommendations.types';

export const mockAdminOversikt:AdminOversiktPayload={
  updatedAt:'2026-12-27T12:00:00.000Z',
  drafts:{status:'partial',totalLoaded:3,items:[
    {bucketId:'blogginnlegg',label:'Blogginnlegg',pendingCount:2,readStatus:'loaded',nextHref:'/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=blogginnlegg:e2e-1',openAction:'neste'},
    {bucketId:'om-folkets-meninger',label:'Om FM',pendingCount:0,readStatus:'loaded',nextHref:null,openAction:'neste'},
    {bucketId:'debattutkast',label:'Debattutkast',pendingCount:1,readStatus:'capped',nextHref:'/dashboard/admin/innhold/redaksjonspult/gjennomgang?item=debattutkast:e2e-2',openAction:'neste'},
    {bucketId:'sak-utkast',label:'Sak-utkast',pendingCount:0,readStatus:'loaded',nextHref:null,openAction:'neste'},
    {bucketId:'avstemningsutkast',label:'Avstemningsutkast',pendingCount:null,readStatus:'unavailable',nextHref:null,openAction:'neste'},
    {bucketId:'sammendrag',label:'Sammendrag',pendingCount:0,readStatus:'loaded',nextHref:null,openAction:'innboks'},
    {bucketId:'oversettelser',label:'Oversettelser',pendingCount:0,readStatus:'loaded',nextHref:null,openAction:'innboks'},
    {bucketId:'innspill-forslag',label:'Innspill-forslag',pendingCount:0,readStatus:'loaded',nextHref:null,openAction:'innboks'},
    {bucketId:'ord-vs-handling',label:'Ord vs. handling',pendingCount:0,readStatus:'exact',nextHref:null,openAction:'innboks'},
  ]},
  health:{
    updatedAt:'2026-12-27T12:00:00.000Z',
    n8n:{status:'unavailable'},
    glitchtip:{status:'ready',unresolvedIssues:208,unresolvedCountCapped:true},
    uptime:{status:'ready',statusPageLinked:true,total:5,up:3,down:1,other:1},
    localAi:{status:'ready',modelAvailable:true},
  },
  rybbit:{last24Hours:{status:'ready',sessions:4,pageviews:20,users:3,dateRange:{startDate:'2026-12-26',endDate:'2026-12-27'}},last7Days:{status:'ready',sessions:40,pageviews:210,users:18,dateRange:{startDate:'2026-12-20',endDate:'2026-12-27'}}},
  votes:{status:'ready',last24Hours:12,last7Days:88},
  personvern:{status:'ready',overdue:0,approaching:1,atLimit:false},
};
export const mockAdminRecommendations:AdminRecommendationsLoadResult={ready:true,snapshot:{
  id:'synthetic',runDate:'2026-12-27',generatedAt:'2026-12-27T10:00:00Z',storedAt:'2026-12-27T10:01:00Z',periodDays:7,model:'synthetic',sourceSummary:null,
  items:[1,2,3,4].map((n)=>({kind:'trend' as const,title:'Syntetisk anbefaling '+n,reason:'Kun en syntetisk anbefaling i testen.',priority:(n===1?1:2) as 1|2|3,metrics:null,links:[],ref:null})),
}};
