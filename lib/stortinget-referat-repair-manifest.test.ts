import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { bindReferatRepairManifest, REFERAT_REPAIR_MANIFEST_SQL } from './stortinget-referat-repair-manifest';
const sha=(s:string)=>s.repeat(64);
const url='https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Referater/Stortinget/2025-2026/refs-202526-04-09/5';
const doc='refs-202526-04-09--5', issue='105663';
const preview={issueId:issue,documentId:doc,sourceUrl:url,old:{contentHash:sha('a'),chunkCount:2,fetchedAt:'2026-04-10T00:00:00Z'},status:'review',
  caseReferenceHash:sha('b'),scopeKind:'debate_sak',candidate:{contentHash:sha('c'),chunkCount:1,chunkHashes:[sha('d')],chars:50},
  oldMatchesFullExport:true,matchesStoredHashAndCount:false,jointMembers:[],reviewRequired:true};
async function run(){
 const db=new PGlite();
 try{
 await db.exec(`CREATE TABLE stortinget_issue_documents(issue_id text,document_id text,source_url text,content_hash text,fetched_at timestamptz,title text,PRIMARY KEY(issue_id,document_id));
 CREATE TABLE document_chunks(id uuid PRIMARY KEY,issue_id text,document_id text,chunk_index int, content text,metadata jsonb,
  embedding_v2 text,embedding_v2_model text,embedding_v2_status text,UNIQUE(issue_id,document_id,chunk_index));`);
 await db.query('INSERT INTO stortinget_issue_documents VALUES ($1,$2,$3,$4,$5,$6)',[issue,doc,url,sha('a'),preview.old.fetchedAt,'syntetisk parent']);
 await db.query(`INSERT INTO document_chunks VALUES
 ('11111111-1111-4111-8111-111111111111',$1,$2,0,'syntetisk alpha','{"section":1}','[1,2]','bge-m3','ready'),
 ('22222222-2222-4222-8222-222222222222',$1,$2,1,'syntetisk beta','{"section":2}','[3,4]','bge-m3','ready')`,[issue,doc]);
 const capture=async()=>{const result=await db.query<{manifest:unknown}>(REFERAT_REPAIR_MANIFEST_SQL,[issue,doc]);return result.rows[0].manifest;};
 const raw=await capture();assert.doesNotMatch(JSON.stringify(raw),/syntetisk alpha|syntetisk beta|syntetisk parent|\[1,2\]/);
 const a=bindReferatRepairManifest(preview,raw);assert.ok(a.ok);assert.equal(a.applyAllowed,false);assert.equal(a.automaticReusableEmbeddings,0);
 assert.deepEqual(bindReferatRepairManifest(preview,await capture()),a);
 const snapshot=raw as {chunks:Array<{exactTextHash:string}>};
 const identical={...preview,candidate:{...preview.candidate,chunkHashes:[snapshot.chunks[0].exactTextHash]}};
 const reuse=bindReferatRepairManifest(identical,raw);assert.ok(reuse.ok);assert.equal(reuse.identicalTextCandidates,1);assert.equal(reuse.automaticReusableEmbeddings,0);
 assert.deepEqual(bindReferatRepairManifest({...preview,status:'joint-review',jointMembers:[{issueId:'105662',agenda:3}]},raw),{ok:false,reason:'JOINT_REVIEW_REQUIRED'});
 assert.equal(bindReferatRepairManifest({...preview,oldMatchesFullExport:false},raw).ok,false);
 assert.equal(bindReferatRepairManifest({...preview,matchesStoredHashAndCount:true},raw).ok,false);
 assert.equal(bindReferatRepairManifest({...preview,issueId:'105662'},raw).ok,false);
 assert.equal(bindReferatRepairManifest({...preview,old:{...preview.old,fetchedAt:'2026-04-10T00:00:00.000001Z'}},raw).ok,false);
 assert.equal(bindReferatRepairManifest(preview,{...snapshot,chunks:snapshot.chunks.slice(1)}).ok,false);
 assert.equal(bindReferatRepairManifest(preview,{...snapshot,chunks:snapshot.chunks.slice().reverse()}).ok,false);
 assert.equal(bindReferatRepairManifest(preview,{...snapshot,chunks:[snapshot.chunks[0],snapshot.chunks[0]]}).ok,false);
 for(const sql of [
  "UPDATE document_chunks SET metadata='{\"section\":9}' WHERE chunk_index=0",
  "UPDATE document_chunks SET embedding_v2='[9,9]' WHERE chunk_index=0",
  "UPDATE document_chunks SET content='syntetisk ny versjon' WHERE chunk_index=0",
  "UPDATE stortinget_issue_documents SET title='syntetisk ny tittel'",
 ]){
  await db.exec('BEGIN');await db.exec(sql);
  const after=bindReferatRepairManifest(preview,await capture());assert.ok(after.ok);assert.notEqual(after.snapshotDigest,a.snapshotDigest);assert.notEqual(after.candidateDigest,a.candidateDigest);
  await db.exec('ROLLBACK');assert.deepEqual(bindReferatRepairManifest(preview,await capture()),a);
 }
 await db.exec('BEGIN');await db.query('DELETE FROM document_chunks WHERE chunk_index=1');assert.equal(bindReferatRepairManifest(preview,await capture()).ok,false);await db.exec('ROLLBACK');
 assert.deepEqual(bindReferatRepairManifest(preview,await capture()),a);
 await db.exec('BEGIN');
 await db.query(`INSERT INTO document_chunks
  SELECT md5(i::text)::uuid,$1,$2,i,'syntetisk','{}',NULL,NULL,'pending'
  FROM generate_series(2,250) i`,[issue,doc]);
 const oversized=await capture() as {chunkCount:number;chunks:unknown[]};
 assert.equal(oversized.chunkCount,251);assert.deepEqual(oversized.chunks,[]);
 assert.equal(bindReferatRepairManifest(preview,oversized).ok,false);
 await db.exec('ROLLBACK');assert.deepEqual(bindReferatRepairManifest(preview,await capture()),a);
 }finally{await db.close();}
 console.log('referat repair manifest: ok (isolated, read-only capture and rollback proof)');
}
void run().catch(e=>{console.error(e);process.exitCode=1;});
