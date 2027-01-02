/**
 * Read-only legacy transcript repair preview. No storage, vectors, mutation,
 * CLI apply mode, or production subscriber. This is not a repair approval.
 * One explicit export is fetched once; case details are verified separately.
 */
import { createHash } from 'crypto';
import { DOMParser } from 'linkedom';
import { chunkDocument, documentContentHash } from '@/lib/document-chunking';
import { htmlToPlainText, sanitizeStortingetHtml } from '@/lib/html-document';
import { parseSakDocuments } from '@/lib/stortinget-documents';
import { parsePublicationPageScope, scopeStortingetPublicationForCaseIngest } from '@/lib/stortinget-publication-scope';
import type { StortingetSakDetail } from '@/lib/stortinget';

const API = 'https://data.stortinget.no/eksport/';
const MAX_CASE_BYTES = 256 * 1024;
const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 12;
const MAX_CHUNKS = 250;
const MAX_CASE_REFS = 100;
const SHA = /^[a-f0-9]{64}$/u;
const ISSUE = /^[1-9]\d{0,11}$/u;
const EXPORT = /^refs-(20\d\d)(\d\d)-(\d\d)-(\d\d)$/u;
type OldRow = {
  issueId: string;
  documentId: string;
  sourceUrl: string;
  title: string;
  contentHash: string;
  chunkCount: number;
  fetchedAt: string;
};
type ScopeMember = { issueId: string; agenda: number };
type PreviewRow = {
  issueId: string;
  documentId: string;
  sourceUrl: string;
  old: { contentHash: string; chunkCount: number; fetchedAt: string };
  status: 'review' | 'joint-review';
  caseReferenceHash: string;
  scopeKind: 'debate_sak' | 'votering' | 'referatsaker';
  candidate: { contentHash: string; chunkCount: number; chunkHashes: string[]; chars: number; };
  oldMatchesFullExport: boolean;
  /** Not proof of the stored chunk identities or embeddings. */
  matchesStoredHashAndCount: boolean;
  /** DOM hints only, not independently verified case affiliations. */
  jointMembers: ScopeMember[];
  reviewRequired: true;
};
type BlockedRow = {
  issueId: string; documentId: string;
  status: 'blocked';
  reason: 'CASE_UNAVAILABLE' | 'REFERENCE_MISMATCH' | 'SCOPE_UNAVAILABLE' | 'JOINT_AMBIGUOUS' | 'TEXT_UNAVAILABLE';
};
type Result =
  | { ok: false; code: 'INVALID_BATCH' | 'EXPORT_UNAVAILABLE' | 'EXPORT_INCOMPLETE' }
  | { ok: true; reviewRequired: true; exportId: string; exportUrl: string; decodedExportHash: string;
      checkedAt: string; oldFullTextHash: string; rows: Array<PreviewRow | BlockedRow> };
function obj(v: unknown): Record<string, unknown> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null;
}
function sha(text: string): string { return createHash('sha256').update(text, 'utf8').digest('hex'); }
function exportDate(id: string): { session: string } | null {
  const m = EXPORT.exec(id);
  if (!m || Number(m[2]) !== (Number(m[1]) + 1) % 100) return null;
  // Parliamentary session October–September; an export whose date cannot be
  // placed unambiguously within the session is not a repair target.
  const year = Number(m[3]) >= 10 ? Number(m[1]) : Number(m[1]) + 1;
  const iso = `${year}-${m[3]}-${m[4]}`;
  const ms = Date.parse(iso + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== iso) return null;
  return { session: `${m[1]}-${Number(m[1]) + 1}` };
}
function canonicalReference(raw: unknown, id: string, session: string): string | null {
  if (typeof raw !== 'string' || raw.length > 512 || raw.trim() !== raw) return null;
  const normalized = raw.startsWith('//') ? 'https:' + raw : raw;
  try {
    const u = new URL(normalized);
    if (u.href !== normalized || u.protocol !== 'https:' || u.hostname !== 'www.stortinget.no' ||
        u.username || u.password || u.port || u.search) return null;
    const prefix = `/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/${session}/${id}/`;
    if (!u.pathname.startsWith(prefix)) return null;
    const suffix = u.pathname.slice(prefix.length);
    if (/^[1-9]\d{0,2}$/u.test(suffix) && !u.hash) return u.href;
    if (suffix === 'referatsaker/' && !u.hash) return u.href;
    if (suffix === 'voteringer' && /^#\d{6}-[1-9]\d{0,2}$/u.test(u.hash)) {
      const scope = parsePublicationPageScope(u.href);
      if (scope.kind !== 'votering') return null;
      const ms = Date.parse(scope.debateDate + 'T00:00:00Z');
      if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== scope.debateDate) return null;
      return u.href;
    }
    return null;
  } catch { return null; }
}
function validOld(row: OldRow, exportId: string, session: string): boolean {
  return typeof row?.issueId === 'string' && ISSUE.test(row.issueId) &&
    typeof row.documentId === 'string' && row.documentId.startsWith(exportId + '--') &&
    /^[a-z0-9-]{1,128}$/u.test(row.documentId) &&
    typeof row.title === 'string' && row.title.length >= 8 && row.title.length <= 512 &&
    canonicalReference(row.sourceUrl,exportId,session) === row.sourceUrl &&
    typeof row.contentHash === 'string' && SHA.test(row.contentHash) &&
    Number.isSafeInteger(row.chunkCount) && row.chunkCount >= 1 && row.chunkCount <= 10_000 &&
    typeof row.fetchedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/u.test(row.fetchedAt) &&
    Number.isFinite(Date.parse(row.fetchedAt));
}
async function bounded(url: string, type: string, max: number, fetcher: typeof fetch): Promise<string | null> {
  try {
    const r = await fetcher(url,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:type},signal:AbortSignal.timeout(8_000)});
    const size = r.headers.get('content-length');
    if (r.status !== 200 || r.redirected || r.url !== url || r.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== type ||
        size !== null && (!/^\d+$/u.test(size) || Number(size) > max) || !r.body) {
      await r.body?.cancel().catch(()=>{}); return null;
    }
    const reader=r.body.getReader();
    try {
      let n=0; const parts: Uint8Array[]=[];
      for (;;) {const p=await reader.read(); if(p.done)break; n+=p.value.length;
        if(n>max){await reader.cancel().catch(()=>{});return null;} parts.push(p.value);}
      return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts));
    } finally { reader.releaseLock(); }
  } catch { return null; }
}
function caseReference(data: unknown,row: OldRow,exportId:string,session:string): { detail:StortingetSakDetail; hash:string } | null {
  const d=obj(data);
  if(!d||typeof d.id!=='number'||String(d.id)!==row.issueId||!Array.isArray(d.publikasjon_referanse_liste)||d.publikasjon_referanse_liste.length>MAX_CASE_REFS)return null;
  const matches=d.publikasjon_referanse_liste.map(obj).filter(r=>r?.eksport_id===exportId&&r.type===10&&
    canonicalReference(r.lenke_url,exportId,session)===row.sourceUrl);
  if(matches.length!==1||matches[0]?.lenke_tekst!==row.title)return null;
  // Match the exact stored document identity with the existing canonical parser.
  // Supply ONLY the exact verified reference, never guessed links or duplicates.
  const detail={id:d.id,henvisning:typeof d.henvisning==='string'?d.henvisning:undefined,
    publikasjon_referanse_liste:[matches[0]]} as StortingetSakDetail;
  const docs=parseSakDocuments(detail);
  if(docs.length!==1||docs[0].id!==row.documentId||docs[0].sourceUrl!==row.sourceUrl||docs[0].exportId!==exportId)return null;
  return {detail,hash:sha(JSON.stringify([row.issueId,exportId,10,row.title,row.sourceUrl,detail.henvisning??null]))};
}
function jointHints(doc:Document,issueId:string,agenda:number): ScopeMember[] | null {
  const nodes=Array.from(doc.querySelectorAll('div.strtngt_sak[data-strtngt-sak-sakid][data-strtngt-sakskartnr]'));
  const own=nodes.filter(n=>n.getAttribute('data-strtngt-sak-sakid')===issueId&&n.getAttribute('data-strtngt-sakskartnr')===String(agenda));
  if(own.length!==1)return null;
  const raw=own[0].getAttribute('data-strtngt-sammenslattesaker');
  if(raw===null)return [];
  const group=raw.split(',');
  if(group.length<2||group.length>20||new Set(group).size!==group.length||!group.includes(String(agenda))||
      group.some(x=>!/^[1-9]\d{0,2}$/u.test(x)))return null;
  const members:ScopeMember[]=[];
  for(const item of group){
    const matches=nodes.filter(n=>n.getAttribute('data-strtngt-sakskartnr')===item);
    if(matches.length!==1)return null;
    const id=matches[0].getAttribute('data-strtngt-sak-sakid')??'';
    const reciprocal=matches[0].getAttribute('data-strtngt-sammenslattesaker')?.split(',');
    if(!ISSUE.test(id)||!reciprocal||reciprocal.length!==group.length||new Set(reciprocal).size!==group.length||reciprocal.some(x=>!group.includes(x)))return null;
    members.push({issueId:id,agenda:Number(item)});
  }
  if(new Set(members.map(m=>m.issueId)).size!==members.length)return null;
  return members.sort((a,b)=>a.agenda-b.agenda);
}
const block=(r:OldRow,reason:BlockedRow['reason']):BlockedRow=>({issueId:r.issueId,documentId:r.documentId,status:'blocked',reason});
export async function previewReferatRepairBatch(
  exportId:string, rows:readonly OldRow[], deps:{fetch?:typeof fetch;now?:()=>Date}={},
):Promise<Result> {
  const parsed=typeof exportId==='string'?exportDate(exportId):null;
  if(!parsed||!Array.isArray(rows)||rows.length<1||rows.length>MAX_ROWS||
      rows.some(r=>!validOld(r,exportId,parsed.session))||
      new Set(rows.map(r=>r.issueId+'|'+r.documentId)).size!==rows.length)return {ok:false,code:'INVALID_BATCH'};
  const runTime=(deps.now??(()=>new Date()))().getTime();
  if(!Number.isFinite(runTime)||rows.some(r=>Date.parse(r.fetchedAt)>runTime))return {ok:false,code:'INVALID_BATCH'};
  const fetcher=deps.fetch??fetch;
  const exportUrl=API+'publikasjon?publikasjonid='+exportId+'&format=html';
  const raw=await bounded(exportUrl,'text/html',MAX_HTML_BYTES,fetcher);
  if(!raw)return {ok:false,code:'EXPORT_UNAVAILABLE'};
  let doc:Document;
  try{doc=new DOMParser().parseFromString(raw,'text/html') as unknown as Document;}catch{return {ok:false,code:'EXPORT_INCOMPLETE'};}
  if(doc.querySelectorAll('html.krnl.strtngt').length!==1||doc.querySelectorAll('body').length!==1||
      doc.querySelectorAll('meta[name="strtngt_dokument_status"]').length!==1||
      doc.querySelector('meta[name="strtngt_dokument_status"]')?.getAttribute('content')!=='komplett'||
      doc.querySelector('body script,body iframe,body object,body embed,body form,body template,body [hidden],body [aria-hidden="true"]'))return {ok:false,code:'EXPORT_INCOMPLETE'};
  const sanitized=sanitizeStortingetHtml(raw), fullPlain=htmlToPlainText(sanitized);
  if(!fullPlain)return {ok:false,code:'EXPORT_INCOMPLETE'};
  const oldFullTextHash=documentContentHash(fullPlain);
  const caseCache=new Map<string,unknown>();
  const output:Array<PreviewRow|BlockedRow>=[];
  for(const row of rows){
    if(!caseCache.has(row.issueId)){
      const body=await bounded(API+'sak?sakid='+row.issueId+'&format=json','application/json',MAX_CASE_BYTES,fetcher);
      let value:unknown=null; if(body)try{value=JSON.parse(body);}catch{/* missing */}
      caseCache.set(row.issueId,value);
    }
    const value=caseCache.get(row.issueId);
    if(!value){output.push(block(row,'CASE_UNAVAILABLE'));continue;}
    const ref=caseReference(value,row,exportId,parsed.session);
    if(!ref){output.push(block(row,'REFERENCE_MISMATCH'));continue;}
    const scope=parsePublicationPageScope(row.sourceUrl);
    if(scope.kind==='full'){output.push(block(row,'SCOPE_UNAVAILABLE'));continue;}
    const members=scope.kind==='debate_sak'?jointHints(doc,row.issueId,scope.agendaNumber):[];
    if(members===null){output.push(block(row,'JOINT_AMBIGUOUS'));continue;}
    const scoped=scopeStortingetPublicationForCaseIngest(sanitized,{sourceUrl:row.sourceUrl,issueId:row.issueId,documentType:'10',exportId,detail:ref.detail});
    if(!scoped){output.push(block(row,'SCOPE_UNAVAILABLE'));continue;}
    const text=htmlToPlainText(scoped);
    const chunks=chunkDocument(text);
    if(!text||chunks.length<1||chunks.length>MAX_CHUNKS){output.push(block(row,'TEXT_UNAVAILABLE'));continue;}
    const candidateHash=documentContentHash(text);
    output.push({
      issueId:row.issueId,documentId:row.documentId,sourceUrl:row.sourceUrl,
      old:{contentHash:row.contentHash,chunkCount:row.chunkCount,fetchedAt:row.fetchedAt},
      status:members.length?'joint-review':'review',
      caseReferenceHash:ref.hash,scopeKind:scope.kind,
      candidate:{contentHash:candidateHash,chunkCount:chunks.length,chunkHashes:chunks.map(c=>documentContentHash(c.content)),chars:text.length},
      oldMatchesFullExport:row.contentHash===oldFullTextHash,
      matchesStoredHashAndCount:candidateHash===row.contentHash&&chunks.length===row.chunkCount,
      jointMembers:members,reviewRequired:true,
    });
  }
  const checkedAt=(deps.now??(()=>new Date()))().getTime();
  if(!Number.isFinite(checkedAt)||checkedAt<runTime)return {ok:false,code:'INVALID_BATCH'};
  return {ok:true,reviewRequired:true,exportId,exportUrl,decodedExportHash:sha(raw),checkedAt:new Date(checkedAt).toISOString(),oldFullTextHash,rows:output};
}
