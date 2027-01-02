import assert from 'node:assert/strict';
import { previewReferatRepairBatch } from './stortinget-referat-repair-preview';
import { documentContentHash } from './document-chunking';
import { htmlToPlainText,sanitizeStortingetHtml } from './html-document';
const id='refs-202526-04-09', title='Stortingsreferat 09.04.2026';
const base='https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/'+id+'/';
const api='https://data.stortinget.no/eksport/';
const exportUrl=api+'publikasjon?publikasjonid='+id+'&format=html';
const html=`<html class="krnl strtngt"><head><title>Fiktivt referat</title><meta name="strtngt_dokument_status" content="komplett"></head><body>
<div class="strtngt_saker">
<div class="strtngt_sak" data-strtngt-sak-sakid="123456" data-strtngt-sakskartnr="1"><p>Fiktiv sak med riktig bevis.</p></div>
<div class="strtngt_sak" data-strtngt-sak-sakid="123457" data-strtngt-sakskartnr="2" data-strtngt-sammenslattesaker="2,3"><p>Fiktiv fellesbehandling, peker videre.</p></div>
<div class="strtngt_sak" data-strtngt-sak-sakid="123458" data-strtngt-sakskartnr="3" data-strtngt-sammenslattesaker="2,3"><p>Fiktiv fellesdebatt med underliggende tekst.</p></div>
<div class="strtngt_voteringer" data-strtngt-sakid="123457" data-strtngt-sakskartnr="2" data-strtngt-debattdato="2026-04-09"><p>Fiktiv votering, ikke hele møtet.</p></div>
</div></body></html>`;
const clk=()=>new Date('2027-01-02T12:00:00Z');
const old=(issueId:string,suffix:string,docSuffix:string=suffix)=>({issueId,documentId:id+'--'+docSuffix,sourceUrl:base+suffix,title,contentHash:documentContentHash(htmlToPlainText(sanitizeStortingetHtml(html))),chunkCount:8,fetchedAt:'2026-04-10T00:00:00Z'});
const rows=[old('123456','1'),old('123457','2'),old('123457','voteringer#090426-2','voteringer-090426-2')];
type Opt={html?:string;wrongExportUrl?:boolean;dupRef?:boolean;caseIdWrong?:boolean};
async function test(input=rows,options:Opt={}){
 const calls:string[]=[];
 const f:typeof fetch=async (req,init)=>{
  const u=String(req);calls.push(u);assert.equal(init?.redirect,'error');assert.equal(init?.credentials,'omit');
  let body:string, type:string;
  if(u===exportUrl){body=options.html??html;type='text/html';}
  else{
   const issue=new URL(u).searchParams.get('sakid')!;
   assert.ok(['123456','123457','123458'].includes(issue));
   const rs=rows.filter(x=>x.issueId===issue).map(x=>({eksport_id:id,type:10,lenke_url:x.sourceUrl.replace('https:',''),lenke_tekst:title}));
   if(options.dupRef)rs.push(rs[0]);
   body=JSON.stringify({id:options.caseIdWrong?999999:Number(issue),henvisning:'Fiktiv referanse',publikasjon_referanse_liste:rs});type='application/json';
  }
  const r=new Response(body,{headers:{'content-type':type}});
  Object.defineProperty(r,'url',{value:options.wrongExportUrl&&u===exportUrl?'https://example.test/':u});return r;
 };
 const r=await previewReferatRepairBatch(id,input,{fetch:f,now:clk});return {r,calls};
}
async function run(){
 const good=await test();
 assert.ok(good.r.ok);
 assert.deepEqual(good.calls,[exportUrl,api+'sak?sakid=123456&format=json',api+'sak?sakid=123457&format=json']);
 assert.deepEqual(good.r.rows.map(r=>r.status),['review','joint-review','review']);
 const [a,b,c]=good.r.rows;
 assert.ok(a.status==='review'&&b.status==='joint-review'&&c.status==='review');
 assert.equal(a.oldMatchesFullExport,true);
 assert.equal(a.candidate.chunkCount,1);
 assert.deepEqual(b.jointMembers,[{issueId:'123457',agenda:2},{issueId:'123458',agenda:3}]);
 assert.equal(c.scopeKind,'votering');
 assert.doesNotMatch(JSON.stringify(good.r),/Fiktiv fellesdebatt|Fiktiv sak med riktig/);
 assert.equal(good.r.reviewRequired,true);
 assert.deepEqual(await test([{...rows[0],sourceUrl:'https://example.test/'}]),{r:{ok:false,code:'INVALID_BATCH'},calls:[]});
 assert.deepEqual(await test([rows[0],rows[0]]),{r:{ok:false,code:'INVALID_BATCH'},calls:[]});
 assert.deepEqual((await test(rows,{wrongExportUrl:true})).r,{ok:false,code:'EXPORT_UNAVAILABLE'});
 assert.deepEqual((await test(rows,{html:html.replace('content="komplett"','content="partial"')})).r,{ok:false,code:'EXPORT_INCOMPLETE'});
 for(const o of [{dupRef:true},{caseIdWrong:true}] as Opt[]){
  const v=await test(rows,o);assert.ok(v.r.ok);assert.equal(v.r.rows[0].status,'blocked');
 }
 const wrongAgenda=await test([old('123456','2')]);assert.ok(wrongAgenda.r.ok);assert.deepEqual(wrongAgenda.r.rows[0],{issueId:'123456',documentId:id+'--2',status:'blocked',reason:'REFERENCE_MISMATCH'});
 const joint=await test(rows,{html:html.replace('data-strtngt-sammenslattesaker="2,3"><p>Fiktiv fellesdebatt','data-strtngt-sammenslattesaker="3,4"><p>Fiktiv fellesdebatt')});
 assert.ok(joint.r.ok);assert.equal(joint.r.rows[1].status,'blocked');assert.equal(joint.r.rows[1].status==='blocked'&&joint.r.rows[1].reason,'JOINT_AMBIGUOUS');
 assert.deepEqual((await test(rows,{html:html.replace('</body>','<script>bad()</script></body>')})).r,{ok:false,code:'EXPORT_INCOMPLETE'});
 assert.deepEqual((await test(rows,{html:html+'x'.repeat(2*1024*1024)})).r,{ok:false,code:'EXPORT_UNAVAILABLE'});
 console.log('stortinget-referat-repair-preview.test.ts: ok');
}
void run().catch(e=>{console.error(e);process.exitCode=1});
