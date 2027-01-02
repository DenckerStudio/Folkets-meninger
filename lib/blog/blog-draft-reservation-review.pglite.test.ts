import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql=readFileSync(new URL('../../docs/architecture/blog-draft-reservation-review.sql',import.meta.url),'utf8');
assert.match(sql,/NOT A SUPABASE MIGRATION/);
const s='fm_blog_reservation_review';
const a='a'.repeat(64), b='b'.repeat(64), proof='c'.repeat(64);
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const time='2027-01-02T20:00:00Z';
const next='2027-01-02T23:01:00Z'; // Jan 3 in Oslo.
const db=new PGlite();
type Result={result:string};
async function result(name:string,args:(string|null)[],casts:string[]){
  const q=await db.query<Result>('SELECT '+s+'.'+name+'('+casts.map((c,i)=>'$'+(i+1)+'::'+c).join(',')+') AS result',args);
  assert.equal(q.rows.length,1);
  return q.rows[0]!.result;
}
const reserve=(n:number,event:string,digest=a,at=time)=>result('reserve_at',[id(n),event,digest,at],['uuid','text','text','timestamptz']);
const dispatch=(n:number,digest=a,at=time)=>result('dispatch_at',[id(n),digest,at],['uuid','text','timestamptz']);
const reconcile=(n:number,outcome:string,evidence:string|null=null,digest=a,at=time)=>
  result('reconcile_at',[id(n),digest,outcome,evidence,at],['uuid','text','text','text','timestamptz']);
async function reset(attempts=0,drafts=0,maxAttempts=10,maxDrafts=6){
  // Synthetic owner activation ONLY in isolated PGlite; no real enable/apply.
  await db.exec('TRUNCATE '+s+'.attempts,'+s+'.legacy_case_locks');
  await db.query('UPDATE '+s+'.control SET enabled=true, cutover_day=$1, history_digest=$2, baseline_attempts=$3, baseline_drafts=$4,max_attempts=$5,max_drafts=$6',
    ['2027-01-02',a,attempts,drafts,maxAttempts,maxDrafts]);
}

async function run(){
  try{
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    await db.exec(sql);
    assert.equal(await reserve(1,'sak-forklart:200614'),'hold_disabled');
    assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM '+s+'.attempts')).rows[0]!.n,0);
    for(const role of ['anon','authenticated','service_role']){
      const privileges=await db.query<{schema:boolean;table:boolean;fn:boolean}>(
        "SELECT has_schema_privilege($1,$2,'USAGE') AS schema, has_table_privilege($1,$3,'INSERT') AS table, has_function_privilege($1,$4,'EXECUTE') AS fn",
        [role,s,s+'.attempts',s+'.reserve_at(uuid,text,text,timestamp with time zone)']);
      assert.deepEqual(privileges.rows[0],{schema:false,table:false,fn:false});
    }
    await reset();
    for(const event of ['sak:0200614','sak:','sak:200614x','SAK:200614','sak:200614 ','horing:1001','research:fixture','sak-forklart:0','sak:200614\n']){
      assert.equal(await reserve(2,event),'hold_invalid');
    }
    assert.equal(await reserve(2,'sak:200614','bad'),'hold_invalid');
    await db.query('INSERT INTO '+s+'.legacy_case_locks VALUES ($1,$2)',['200614',a]);
    assert.equal(await reserve(2,'sak:200614'),'hold_case_locked');
    assert.equal(await reserve(2,'sak-forklart:200614'),'hold_case_locked');
    await db.query('UPDATE '+s+'.legacy_case_locks SET history_digest=$1',[b]);
    assert.equal(await reserve(2,'sak:200610'),'hold_history_mismatch');
    await reset();
    assert.equal(await reserve(1,'sak-forklart:200614'),'reserved');
    assert.equal(await reserve(1,'sak-forklart:200614'),'existing_reserved');
    assert.equal(await reserve(1,'sak:200610'),'hold_request_conflict');
    assert.equal(await reserve(1,'sak-forklart:200614',b),'hold_request_conflict');
    assert.equal(await reconcile(1,'unknown'),'hold_transition');
    assert.equal(await reserve(2,'sak:200614'),'hold_case_locked');

    // Single PGlite connection: concurrently submitted promises are serialized
    // by the harness, NOT two independent PG transactions. Still tests actual
    // SQL invariants, duplicate application responses and budget transitions.
    await reset(9,5);
    const competing=await Promise.all([reserve(3,'sak:200614'),reserve(4,'sak-forklart:200610')]);
    assert.deepEqual([...competing].sort(),['hold_budget','reserved']);
    assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM '+s+'.attempts')).rows[0]!.n,1);
    await reset();
    const aliases=await Promise.all([reserve(5,'sak:200614'),reserve(6,'sak-forklart:200614')]);
    assert.deepEqual([...aliases].sort(),['hold_case_locked','reserved']);

    // Unknown writes cannot be dispatched twice or released by a false
    // negative/absent read, and preserve slots across Oslo midnight.
    await reset(0,0,10,1);
    assert.equal(await reserve(7,'sak-forklart:200614'),'reserved');
    assert.equal(await dispatch(7,b),'hold_invalid');
    assert.equal(await dispatch(7),'dispatch_once');
    assert.equal(await dispatch(7),'existing_dispatched');
    assert.equal(await reconcile(7,'no_send'),'hold_transition');
    assert.equal(await reconcile(7,'drafted'), 'hold_transition');
    assert.equal(await reconcile(7,'unknown'),'unknown');
    assert.equal(await reserve(8,'sak-forklart:200610',a,next),'hold_budget');
    assert.equal(await reserve(8,'sak:200614',a,next),'hold_case_locked');
    assert.equal(await reconcile(7,'drafted',proof,b,next),'hold_invalid');
    assert.equal(await reconcile(7,'drafted',proof,a,next),'drafted');
    assert.equal(await dispatch(7,a,next),'existing_drafted');
    assert.equal(await reserve(8,'sak:200610',a,next),'hold_budget');
    assert.equal(await reconcile(7,'unknown',null,a,next),'existing_drafted');
    assert.equal(await reserve(8,'sak:200610',a,'2027-01-03T23:01:00Z'),'reserved');

    // A definitely unsent attempt before dispatch may release draft slot but
    // not attempt, and no implicit retry of the same case (conservative).
    await reset(0,0,1,1);
    assert.equal(await reserve(9,'sak:200614'),'reserved');
    assert.equal(await reconcile(9,'no_send'),'no_send');
    assert.equal(await dispatch(9),'existing_no_send');
    assert.equal(await reserve(10,'sak-forklart:200614'),'hold_case_locked');
    assert.equal(await reserve(10,'sak:200610'),'hold_budget');
    await reset(0,0,2,1);
    assert.equal(await reserve(11,'sak:200614'),'reserved');
    assert.equal(await reconcile(11,'no_send'),'no_send');
    assert.equal(await reserve(12,'sak:200610'),'reserved');
    assert.equal(await dispatch(12,a,'2027-01-02T20:06:00Z'),'hold_expired');

    await reset();
    assert.equal(await reserve(13,'sak:200614'),'reserved');
    assert.equal(await dispatch(13),'dispatch_once');
    await db.exec('UPDATE '+s+'.control SET enabled=false');
    assert.equal(await reserve(14,'sak:200610'),'hold_disabled');
    assert.equal(await dispatch(13),'hold_disabled');
    assert.equal(await reconcile(13,'unknown'),'unknown');
    assert.equal(await reconcile(13,'duplicate',proof),'duplicate');
    assert.equal(await reserve(14,'sak:200610'),'hold_disabled');

    // No earlier-day or backward timestamp reservation. No non-read-committed
    // call can run its check under a stale repeatable-read transaction snapshot.
    await reset();
    assert.equal(await reserve(15,'sak:200614',a,'2027-01-01T20:00:00Z'),'hold_clock');
    await db.exec('BEGIN ISOLATION LEVEL REPEATABLE READ');
    assert.equal(await reserve(15,'sak:200614'),'hold_isolation');
    await db.exec('ROLLBACK');
    console.log('blog draft reservation review: isolated actual SQL transitions and serialized fixture races passed (not multi-connection)');
  }finally{await db.close();}
}
void run().catch(e=>{console.error(e);process.exitCode=1;});
