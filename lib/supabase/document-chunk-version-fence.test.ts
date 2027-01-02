import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { documentContentHash } from '../document-chunking';

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const section = (raw: string, start: string, end: string) => {
  const from = raw.indexOf(start);
  const to = raw.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, `Missing SQL section: ${start}`);
  return raw.slice(from, to);
};
const vec = '[' + Array(1024).fill('0.001').join(',') + ']';

type Row = {
  id: string; content: string; ready: boolean; embedding_v2_status: string;
  embedding_v2_attempts: number; embedding_v2_model: string | null;
  embedded_at: boolean; claimed_at: boolean; embedding_v2_claimed_by: string | null;
};

async function run() {
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(read('supabase/tests/pglite-docling-upsert-schema.sql'));
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE FUNCTION public.vector_dims(value text) RETURNS int LANGUAGE sql IMMUTABLE AS $$ SELECT jsonb_array_length(value::jsonb) $$;
      ALTER TABLE public.document_chunks ADD COLUMN embedding_v2_model text, ADD COLUMN embedding_v2_at timestamptz,
      ADD COLUMN embedding_v2_claimed_at timestamptz, ADD COLUMN embedding_v2_claimed_by text;`);
    const oldDocling = read('supabase/migrations/20261022103000_docling_ingest_and_embedding_v2_rpcs.sql');
    const newDocling = read('supabase/migrations/20261207120000_drop_legacy_embedding_v1.sql');
    const leases = read('supabase/migrations/20261026110300_embedding_v2_chunk_leases.sql');
    // Extract just the requested function through its closing body delimiter,
    // instead of relying on the name of an unrelated adjacent migration item.
    const doclingStart=newDocling.indexOf('CREATE OR REPLACE FUNCTION public.n8n_upsert_docling_document');
    const doclingBody=newDocling.indexOf('AS $$',doclingStart);
    const doclingEnd=newDocling.indexOf('\n$$;',doclingBody);
    assert.ok(doclingStart>=0 && doclingBody>doclingStart && doclingEnd>doclingBody);

    await db.exec([
      section(oldDocling, 'CREATE OR REPLACE FUNCTION public._n8n_docling_validate_doc',
        'CREATE OR REPLACE FUNCTION public.n8n_upsert_docling_document'),
      newDocling.slice(doclingStart,doclingEnd+4),
      // The PGlite vector extension crashes inside PL/pgSQL here. Substitute
      // text for the vector type only: actual save/control flow and lease predicates
      // are unchanged. Real pgvector execution remains a separate required test.
      section(leases, 'CREATE OR REPLACE FUNCTION public.save_embeddings_v2(',
        'REVOKE ALL ON FUNCTION public.n8n_claim_chunks_missing_v2').replaceAll('vector(1024)', 'text'),
    ].join('\n').replace(/^REVOKE ALL ON FUNCTION[\s\S]*?;$/gm, '').replace(/^GRANT EXECUTE ON FUNCTION[\s\S]*?;$/gm, ''));

    const upsert = async (doc: string, changed: string, stable = 'Same text', target: 'sak' | 'horing' = 'sak') => {
      const markdown = changed + '\n\n' + stable;
      const context = target === 'sak' ? {issue_id: 'sak-1', document_type:'innstilling'} : {hearing_id:'horing-1', document_kind:'notat'};
      const payload = {...context, document_id:doc, title:'Fixture', content_markdown:markdown, content_hash:documentContentHash(markdown), chunker:'md-sections-v1'};
      const result = await db.query<{ result: {status?:string} }>('SELECT public.n8n_upsert_docling_document($1,$2::jsonb,$3::jsonb) AS result',
        [target, JSON.stringify(payload), JSON.stringify([{chunk_index:0,content:changed},{chunk_index:1,content:stable}])]);
      assert.equal(result.rows[0]?.result.status,'upserted');
    };
    const row = async (doc: string, index: number) => {
      const result = await db.query<Row>(`SELECT id,content,embedding_v2 IS NOT NULL AS ready,
        embedding_v2_status,embedding_v2_attempts,embedding_v2_model,
        embedding_v2_at IS NOT NULL AS embedded_at,embedding_v2_claimed_at IS NOT NULL AS claimed_at,embedding_v2_claimed_by
        FROM public.document_chunks WHERE document_id=$1 AND chunk_index=$2`,[doc,index]);
      assert.equal(result.rows.length,1);
      return result.rows[0]!;
    };
    const claim = (id:string,worker:string) => db.query('UPDATE public.document_chunks SET embedding_v2_claimed_by=$2,embedding_v2_claimed_at=now() WHERE id=$1',[id,worker]);
    const save = async (id:string,worker:string|null,force=false,embedding=vec) => (await db.query<{result:{saved:number;skipped:number;failed:number}}>(
      'SELECT public.save_embeddings_v2($1::jsonb,$2,$3,$4,300) AS result',
      [JSON.stringify([{id,embedding}]),'model-fixture',force,worker])).rows[0]!.result;

    // Before: exact legacy document RPC changes content on the same UUID and
    // retains the worker lease. Existing save RPC accepts an old-content vector.
    await upsert('before','Old text');
    const old = await row('before',0);
    await claim(old.id,'old-worker');
    await upsert('before','New text');
    const changedBefore = await row('before',0);
    assert.equal(changedBefore.id,old.id);
    assert.equal(changedBefore.embedding_v2_claimed_by,'old-worker');
    assert.equal((await save(old.id,'old-worker')).saved,1);
    assert.equal((await row('before',0)).ready,true);

    const draft = read('docs/architecture/document-chunk-version-fence-draft.sql');
    assert.match(draft,/NOT A SUPABASE MIGRATION/);
    assert.match(draft,/ROLLBACK;\s*$/);
    const ddl = section(draft,'-- BEGIN REVIEW-ONLY DDL','-- END REVIEW-ONLY DDL');
    // An unexpected inbound FK must abort installation without changing the table.
    await db.exec('CREATE TABLE public.external_reference(id uuid REFERENCES public.document_chunks(id))');
    await db.exec('BEGIN');
    await assert.rejects(db.exec(ddl),/incoming foreign key/);
    await db.exec('ROLLBACK; DROP TABLE public.external_reference');
    await db.exec('BEGIN; '+ddl+' COMMIT;');
    for (const role of ['anon','authenticated','service_role']) {
      const grant=await db.query<{allowed:boolean}>(`SELECT has_function_privilege($1,'public.invalidate_changed_document_chunk_embedding()','EXECUTE') AS allowed`,[role]);
      assert.equal(grant.rows[0]?.allowed,false);
    }

    // After: both the actual case and hearing writers preserve unchanged chunks,
    // invalidate changed content versions, and stale UUIDs cannot save vectors.
    for (const [target,doc] of [['sak','after-sak'],['horing','after-hearing']] as const) {
      await upsert(doc,'Old text','Stable content',target);
      const oldRow=await row(doc,0);
      const stableRow=await row(doc,1);
      await claim(oldRow.id,'old-worker');
      await db.query('UPDATE public.document_chunks SET embedding_v2_attempts=2,embedding_v2_model=\'old-model\',embedding_v2_at=now() WHERE id=$1',[oldRow.id]);
      await claim(stableRow.id,'stable-worker');
      assert.equal((await save(stableRow.id,'stable-worker')).saved,1);
      await upsert(doc,'New text','Stable content',target);
      const after=await row(doc,0);
      assert.notEqual(after.id,oldRow.id);
      assert.deepEqual({...after,id:'new'},{
        id:'new',content:'New text',ready:false,embedding_v2_status:'pending',embedding_v2_attempts:0,
        embedding_v2_model:null,embedded_at:false,claimed_at:false,embedding_v2_claimed_by:null});
      assert.deepEqual(await row(doc,1),{...stableRow,ready:true,embedding_v2_status:'ready',
        embedding_v2_model:'model-fixture',embedded_at:true,claimed_at:false,embedding_v2_claimed_by:null});
      assert.equal((await save(oldRow.id,'old-worker')).saved,0);
      assert.equal((await save(oldRow.id,null,true)).saved,0);
      assert.equal((await save(oldRow.id,'old-worker',false,'invalid')).failed,1);
      assert.deepEqual(await row(doc,0),after);
      await claim(after.id,'new-worker');
      assert.equal((await save(after.id,'new-worker')).saved,1);
      assert.equal((await row(doc,0)).ready,true);
    }

    // Direct PostgREST-style upsert changes only text by natural key: the same
    // trigger invalidates a ready embedding without relying on writer options.
    await db.exec(`INSERT INTO public.document_chunks(issue_id,document_id,chunk_index,content)
      VALUES ('sak-1','direct',0,'First')`);
    const directOld=await row('direct',0);
    assert.equal((await save(directOld.id,null)).saved,1);
    await db.exec(`INSERT INTO public.document_chunks(issue_id,document_id,chunk_index,content)
      VALUES ('sak-1','direct',0,'Second')
      ON CONFLICT(issue_id,document_id,chunk_index) DO UPDATE SET content=EXCLUDED.content`);
    const directNew=await row('direct',0);
    assert.notEqual(directNew.id,directOld.id);
    assert.equal(directNew.ready,false);
    assert.equal((await save(directOld.id,null,true)).saved,0);
    await claim(directNew.id,'same-text-worker');
    await db.query('UPDATE public.document_chunks SET content=content,metadata=\'{"review":true}\'::jsonb WHERE id=$1',[directNew.id]);
    assert.equal((await row('direct',0)).id,directNew.id);
    assert.equal((await row('direct',0)).embedding_v2_claimed_by,'same-text-worker');
    assert.equal((await save(directNew.id,'same-text-worker')).saved,1);
    console.log('Version fence: reproduced stale save before; case, hearing and direct upsert protected after (isolated SQL with text vector stand-in, not production).');
  } finally { await db.close(); }
}
void run();
