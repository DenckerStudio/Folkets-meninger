/**
 * Read-only snapshot manifest for the historical transcript repair PREVIEW.
 * No database connection, mutation, backup, apply, or embedding reuse here.
 * Call the exported statement in a bounded READ ONLY transaction; produce
 * no source text or vectors outside PostgreSQL. The full-row hash binds all
 * current stored columns including metadata, timestamps and vector values.
 *
 * PostgreSQL JSONB text serialization is only a CAS identity within the same
 * database/version, not a portable semantic hash or a restore guarantee.
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';

export const REFERAT_REPAIR_MAX_MANIFEST_CHUNKS = 250;
const hash = z.string().regex(/^[0-9a-f]{64}$/u);
const issue = z.string().regex(/^[1-9]\d{0,11}$/u);
const doc = z.string().regex(/^refs-20\d{4}-\d{2}-\d{2}--[a-z0-9-]{1,100}$/u);
const instant = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/u);
const n = z.number().int().min(1).max(REFERAT_REPAIR_MAX_MANIFEST_CHUNKS);

/** $1 issue ID, $2 document ID. Exact association only; no arbitrary identifiers. */
export const REFERAT_REPAIR_MANIFEST_SQL = `
WITH parent AS MATERIALIZED (
 SELECT d.* FROM public.stortinget_issue_documents d
 WHERE d.issue_id=$1 AND d.document_id=$2
), chunk_count AS (
 SELECT count(*)::int AS n
 FROM public.document_chunks c JOIN parent d USING (issue_id, document_id)
), bounded AS MATERIALIZED (
 SELECT c.* FROM public.document_chunks c JOIN parent d USING (issue_id, document_id)
 WHERE (SELECT n FROM chunk_count) BETWEEN 1 AND ${REFERAT_REPAIR_MAX_MANIFEST_CHUNKS}
), fingerprints AS (
 SELECT c.id::text AS id, c.chunk_index AS "index",
   encode(sha256(convert_to(to_jsonb(c)::text,'UTF8')),'hex') AS "rowHash",
   encode(sha256(convert_to(c.content,'UTF8')),'hex') AS "exactTextHash",
   c.embedding_v2_model AS "modelTag", c.embedding_v2_status AS "embeddingStatus",
   c.embedding_v2 IS NOT NULL AS "hasVector"
 FROM bounded c
)
SELECT jsonb_build_object(
 'issueId', d.issue_id, 'documentId',d.document_id, 'sourceUrl',d.source_url,
 'contentHash',d.content_hash,
 'fetchedAt',to_char(d.fetched_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
 'documentRowHash',encode(sha256(convert_to(to_jsonb(d)::text,'UTF8')),'hex'),
 'chunkCount',(SELECT n FROM chunk_count),
 'chunks',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY f."index",f.id) FROM fingerprints f),'[]'::jsonb)
) AS manifest FROM parent d
`;

const chunkSchema = z.object({
  id: z.string().uuid(), index: z.number().int().nonnegative(),
  rowHash: hash, exactTextHash: hash,
  modelTag: z.string().max(200).nullable(),
  embeddingStatus: z.enum(['ready','pending','failed']).nullable(),
  hasVector: z.boolean(),
}).strict();
const snapshotSchema = z.object({
  issueId: issue, documentId: doc, sourceUrl: z.string().max(512),
  contentHash: hash, fetchedAt: instant, documentRowHash: hash,
  chunkCount: n, chunks: z.array(chunkSchema).min(1).max(REFERAT_REPAIR_MAX_MANIFEST_CHUNKS),
}).strict();
const previewSchema = z.object({
  issueId: issue, documentId: doc, sourceUrl: z.string().max(512),
  old: z.object({contentHash:hash,chunkCount:n,fetchedAt:instant}).strict(),
  status: z.enum(['review','joint-review']), caseReferenceHash: hash,
  scopeKind:z.enum(['debate_sak','votering','referatsaker']),
  candidate:z.object({contentHash:hash,chunkCount:n,chunkHashes:z.array(hash).min(1).max(REFERAT_REPAIR_MAX_MANIFEST_CHUNKS),chars:z.number().int().positive()}).strict(),
  oldMatchesFullExport:z.boolean(), matchesStoredHashAndCount:z.boolean(),
  jointMembers:z.array(z.object({issueId:issue,agenda:z.number().int().positive()}).strict()).max(20),
  reviewRequired:z.literal(true),
}).strict();
function timestamp(s:string):string {
  const m=/^(.*?)(?:\.(\d{1,6}))?Z$/u.exec(s);
  return m ? m[1]+'.'+(m[2]??'').padEnd(6,'0')+'Z' : s;
}
function sha(input: string): string {return createHash('sha256').update(input,'utf8').digest('hex');}
export type RepairManifestResult =
  | {ok:false;reason:'INVALID_INPUT'|'OLD_SNAPSHOT_MISMATCH'|'INCOMPLETE_CHUNKS'|'JOINT_REVIEW_REQUIRED'|'NOT_FULL_EXPORT'|'ALREADY_MATCHES'}
  | {ok:true; manifestVersion:'referat-repair-v1'; reviewRequired:true; applyAllowed:false; snapshotDigest:string; candidateDigest:string;
     oldCount:number; candidateCount:number; identicalTextCandidates:number; automaticReusableEmbeddings:0};

/**
 * Verify preview and exact captured DB association. Full-row digests bind any
 * in-place update; per-row records are ordered and complete. No claim of model
 * identity from model tags, no reuse promise until trusted digest provenance
 * and actual vector integrity have been independently verified.
 */
export function bindReferatRepairManifest(preview:unknown,snapshot:unknown):RepairManifestResult {
  const p=previewSchema.safeParse(preview),s=snapshotSchema.safeParse(snapshot);
  if(!p.success||!s.success)return {ok:false,reason:'INVALID_INPUT'};
  const v=p.data, row=s.data;
  if(v.issueId!==row.issueId||v.documentId!==row.documentId||v.sourceUrl!==row.sourceUrl||
     v.old.contentHash!==row.contentHash||v.old.chunkCount!==row.chunkCount||timestamp(v.old.fetchedAt)!==timestamp(row.fetchedAt))
    return {ok:false,reason:'OLD_SNAPSHOT_MISMATCH'};
  if(row.chunks.length!==row.chunkCount||
     new Set(row.chunks.map(c=>c.id)).size!==row.chunkCount||
     row.chunks.some((c,i)=>c.index!==i))
    return {ok:false,reason:'INCOMPLETE_CHUNKS'};
  if(v.status==='joint-review'||v.jointMembers.length>0)return {ok:false,reason:'JOINT_REVIEW_REQUIRED'};
  if(!v.oldMatchesFullExport)return {ok:false,reason:'NOT_FULL_EXPORT'};
  if(v.matchesStoredHashAndCount)return {ok:false,reason:'ALREADY_MATCHES'};
  if(v.candidate.chunkHashes.length!==v.candidate.chunkCount)return {ok:false,reason:'INVALID_INPUT'};
  const oldText=new Set(row.chunks.map(c=>c.exactTextHash));
  const snapshotDigest=sha(JSON.stringify(['referat-repair-v1',row.issueId,row.documentId,row.sourceUrl,row.contentHash,timestamp(row.fetchedAt),
    row.documentRowHash,row.chunkCount,row.chunks.map(c=>[c.id,c.index,c.rowHash,c.exactTextHash,c.modelTag,c.embeddingStatus,c.hasVector])]));
  const candidateDigest=sha(JSON.stringify(['referat-repair-v1',snapshotDigest,v.caseReferenceHash,v.scopeKind,
    v.candidate.contentHash,v.candidate.chunkCount,v.candidate.chunkHashes,v.candidate.chars]));
  return {ok:true,manifestVersion:'referat-repair-v1',reviewRequired:true,applyAllowed:false,snapshotDigest,candidateDigest,
    oldCount:row.chunkCount,candidateCount:v.candidate.chunkCount,
    identicalTextCandidates:v.candidate.chunkHashes.filter(h=>oldText.has(h)).length,automaticReusableEmbeddings:0};
}
