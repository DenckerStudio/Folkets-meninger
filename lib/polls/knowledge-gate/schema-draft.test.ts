import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

/** Synthetic isolated schema check; docs file never enters supabase/migrations. */
async function run() {
  const draft=readFileSync(join(process.cwd(),'docs/architecture/poll-knowledge-gate-schema-draft.sql'),'utf8');
  assert.match(draft,/NOT A SUPABASE MIGRATION/);
  assert.match(draft,/ROLLBACK;\s*$/);
  const start=draft.indexOf('-- BEGIN REVIEW-ONLY DDL');
  const end=draft.indexOf('-- END REVIEW-ONLY DDL');
  assert.ok(start>=0 && end>start);
  const ddl=draft.slice(start,end);
  const db=new PGlite();
  try {
    await db.exec(`CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE TABLE public.polls(id uuid PRIMARY KEY);
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;`);
    await db.exec(ddl);
    // Simulate an installation where roles can use private schema, but still
    // cannot read/write these specific restricted tables.
    await db.exec('GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;');
    for(const role of ['anon','authenticated','service_role']){
      for(const table of ['poll_knowledge_versions','poll_knowledge_gates','poll_knowledge_pass_receipts']){
        const r=await db.query<{can_select:boolean;can_insert:boolean}>(`SELECT
          has_table_privilege($1, $2, 'SELECT') AS can_select,
          has_table_privilege($1, $2, 'INSERT') AS can_insert`,[role,`private.${table}`]);
        assert.deepEqual(r.rows,[{can_select:false,can_insert:false}]);
      }
    }
    const rls=await db.query<{relrowsecurity:boolean}>(`SELECT c.relrowsecurity FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='private' AND c.relname IN ('poll_knowledge_versions','poll_knowledge_gates','poll_knowledge_pass_receipts')`);
    assert.equal(rls.rows.length,3);assert.ok(rls.rows.every(row=>row.relrowsecurity));
    const id=(n:number)=>`00000000-0000-4000-8000-${n.toString(16).padStart(12,'0')}`;
    const user=id(1),reviewer=id(2),p1=id(3),p2=id(4),v1=id(5),v2=id(6),v3=id(7);
    await db.query('INSERT INTO auth.users VALUES ($1),($2)',[user,reviewer]);
    await db.query('INSERT INTO public.polls VALUES ($1),($2)',[p1,p2]);
    const version=(poll:string,vid:string,n:number)=>db.query(`INSERT INTO private.poll_knowledge_versions
      (version_id,poll_id,version_number,poll_snapshot,poll_content_hash,question_bank,source_manifest,bank_hash,reviewed_by,reviewed_at,review_checks)
      VALUES($1,$2,$3,$4::jsonb,$5,$6::jsonb,$7::jsonb,$8,$9,'2027-01-01T12:00:00Z','{}'::jsonb)`,
      [vid,poll,n,JSON.stringify({track:'stortinget',stortingetIssueId:'200614'}),'a'.repeat(64),'[{},{},{}]','[{}]','b'.repeat(64),reviewer]);
    await version(p1,v1,1);await version(p2,v2,1);await version(p1,v3,2);
    await assert.rejects(db.query('INSERT INTO private.poll_knowledge_gates(poll_id,version_id) VALUES($1,$2)',[p1,v2]));
    await db.query('INSERT INTO private.poll_knowledge_gates(poll_id,version_id) VALUES($1,$2)',[p1,v1]);
    const receipt=(pid:string,vid:string,expires='2027-01-02T12:00:00Z',suffix='')=>
      db.query(`INSERT INTO private.poll_knowledge_pass_receipts(user_id,poll_id,version_id,passed_at,expires_at)
        VALUES($1,$2,$3,'2027-01-01T12:00:00Z',$4) ${suffix}`,[user,pid,vid,expires]);
    await assert.rejects(receipt(p2,v1)); // cross-poll
    await assert.rejects(receipt(p1,v3)); // approved but inactive
    await assert.rejects(receipt(p1,v1,'2027-01-03T12:00:00Z')); // >24h
    await assert.rejects(receipt(p1,v1,'2027-01-01T12:00:00Z')); // nonpositive
    await receipt(p1,v1);
    await assert.rejects(receipt(p1,v1));
    await receipt(p1,v1,'2027-01-02T12:00:00Z','ON CONFLICT DO NOTHING');
    const count=await db.query<{n:number}>('SELECT count(*)::int n FROM private.poll_knowledge_pass_receipts');
    assert.equal(count.rows[0].n,1);
    // Active pointer cannot silently change underneath an existing completion.
    await assert.rejects(db.query('UPDATE private.poll_knowledge_gates SET version_id=$1 WHERE poll_id=$2',[v3,p1]));
    const columns=await db.query<{column_name:string}>(`SELECT column_name FROM information_schema.columns
      WHERE table_schema='private' AND table_name='poll_knowledge_pass_receipts' ORDER BY ordinal_position`);
    assert.deepEqual(columns.rows.map(row=>row.column_name),['user_id','poll_id','version_id','passed_at','expires_at']);
    await db.query('DELETE FROM auth.users WHERE id=$1',[user]);
    assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM private.poll_knowledge_pass_receipts')).rows[0].n,0);
    await db.query('DELETE FROM auth.users WHERE id=$1',[reviewer]);
    assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM private.poll_knowledge_versions WHERE reviewed_by IS NOT NULL')).rows[0].n,0);
    // This draft deliberately does not implement activation/RPC/withdrawal triggers.
    // Those require a future separately reviewed migration and concurrency tests.
  } finally { await db.close(); }
  console.log('poll knowledge-gate schema draft synthetic tests passed');
}
void run();
