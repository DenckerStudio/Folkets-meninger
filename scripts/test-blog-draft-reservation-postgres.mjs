// REVIEW-ONLY PostgreSQL integration test. Requires its dedicated ephemeral
// PR CI service, never accepts DATABASE_URL, host, port, user or password env.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
import pg from 'pg';

const run=process.env.GITHUB_RUN_ID;
const attempt=process.env.GITHUB_RUN_ATTEMPT;
assert.equal(process.env.GITHUB_ACTIONS,'true','requires dedicated GitHub Actions service');
assert.equal(process.env.GITHUB_EVENT_NAME,'pull_request','PR-only fixture');
assert.match(run??'',/^[1-9][0-9]{0,19}$/);
assert.match(attempt??'',/^[1-9][0-9]{0,5}$/);
const database='fm_blog_reservation_'+run+'_'+attempt;
const user='fm_reservation_ci_owner';
const config={host:'127.0.0.1',port:54329,database,user,
  password:'fm-reservation-ci-only-not-a-secret',ssl:false,
  application_name:'fm_blog_reservation_ci',connectionTimeoutMillis:5000,
  statement_timeout:15000,lock_timeout:12000,
};
const schema='fm_blog_reservation_review';
const sql=readFileSync(new URL('../docs/architecture/blog-draft-reservation-review.sql',import.meta.url),'utf8');
assert.match(sql,/NOT A SUPABASE MIGRATION/);
const A='a'.repeat(64), B='b'.repeat(64), PROOF='c'.repeat(64);
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const today='2027-01-02T20:00:00Z', next='2027-01-02T23:01:00Z'; // Oslo Jan 3
const clients=new Set();
async function connect(){
  const c=new pg.Client(config);
  await c.connect();
  clients.add(c);
  const {rows:[row]}=await c.query(
    "SELECT current_database() AS db,current_user AS actor,current_setting('server_version_num')::int AS version,pg_catalog.pg_backend_pid() AS pid,(SELECT pg_catalog.pg_get_userbyid(datdba) FROM pg_catalog.pg_database WHERE datname=current_database()) AS owner");
  assert.deepEqual([row.db,row.actor,row.owner],[database,user,user],'not dedicated fixture database');
  assert.ok(row.version>=160000&&row.version<170000,'expected PostgreSQL 16 CI image');
  const {rows:[isolation]}=await c.query('SHOW transaction_isolation');
  assert.equal(isolation.transaction_isolation,'read committed');
  c.fixturePid=row.pid;
  return c;
}
async function close(c){
  if(!clients.has(c))return;
  clients.delete(c);
  await c.end();
}
const value=async(c,fn,args,casts)=>{
  const {rows}=await c.query('SELECT '+schema+'.'+fn+'('+casts.map((type,i)=>'$'+(i+1)+'::'+type).join(',')+') AS result',args);
  assert.equal(rows.length,1);
  return rows[0].result;
};
const reserve=(c,n,event,digest=A,at=today)=>value(c,'reserve_at',[id(n),event,digest,at],['uuid','text','text','timestamptz']);
const dispatch=(c,n,digest=A,at=today)=>value(c,'dispatch_at',[id(n),digest,at],['uuid','text','timestamptz']);
const reconcile=(c,n,outcome,proof=null,digest=A,at=today)=>value(c,'reconcile_at',[id(n),digest,outcome,proof,at],['uuid','text','text','text','timestamptz']);
async function reset(c,attempts=0,drafts=0,maxAttempts=10,maxDrafts=6){
  // Only fixture owner; never production activation/import. Each race begins
  // with an empty isolated journal and synthetic cutover/baseline.
  await c.query('TRUNCATE '+schema+'.attempts,'+schema+'.legacy_case_locks');
  await c.query('UPDATE '+schema+'.control SET enabled=true,cutover_day=$1,history_digest=$2,baseline_attempts=$3,baseline_drafts=$4,max_attempts=$5,max_drafts=$6',
    ['2027-01-02',A,attempts,drafts,maxAttempts,maxDrafts]);
}
const count=async c=>Number((await c.query('SELECT count(*) AS n FROM '+schema+'.attempts')).rows[0].n);
const row=async(c,n)=>(await c.query('SELECT state,case_id,proof_digest FROM '+schema+'.attempts WHERE request_id=$1',[id(n)])).rows[0];
async function waitBlocked(observer,waiter,blocker,done){
  const deadline=Date.now()+5000;
  while(Date.now()<deadline){
    assert.equal(done(),false,'contender settled before proven lock wait');
    const {rows:[r]}=await observer.query('SELECT $2::int=ANY(pg_catalog.pg_blocking_pids($1::int)) AS blocked',[waiter.fixturePid,blocker.fixturePid]);
    if(r.blocked)return;
    await sleep(25);
  }
  assert.fail('distinct PostgreSQL backend did not block on transaction');
}
async function blockedRace(observer,first,second,before,after,finish='COMMIT'){
  assert.notEqual(first.fixturePid,second.fixturePid);
  assert.notEqual(observer.fixturePid,first.fixturePid);
  assert.notEqual(observer.fixturePid,second.fixturePid);
  await first.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  let contender;
  try{
    const prior=await before();
    let settled=false;
    contender=after().then(v=>({ok:true,value:v}),e=>({ok:false,error:e})).finally(()=>{settled=true;});
    await waitBlocked(observer,second,first,()=>settled);
    await first.query(finish);
    const result=await contender;
    if(!result.ok)throw result.error;
    return [prior,result.value];
  }catch(e){
    await first.query('ROLLBACK').catch(()=>{});
    if(contender)await contender;
    throw e;
  }
}
async function initialise(c){
  // Strict pre-mutation proof: new run-specific DB and unique fixture owner
  // already verified at connect; reject ANY non-system schemas or old roles.
  const {rows:[fresh]}=await c.query(
    "SELECT (SELECT count(*)::int FROM pg_catalog.pg_namespace WHERE nspname !~ '^pg_' AND nspname NOT IN ('public','information_schema')) AS schemas,(SELECT count(*)::int FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated','service_role')) AS roles,(SELECT count(*)::int FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')) AS public_relations");
  assert.deepEqual(fresh,{schemas:0,roles:0,public_relations:0},'fixture must be fresh; no mutation on existing database');
  await c.query('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  await c.query(sql); // review-only DDL explicitly in isolated test database
}
try{
  const obs=await connect();
  await initialise(obs);
  let one=await connect();
  const two=await connect();
  assert.equal(new Set([obs.fixturePid,one.fixturePid,two.fixturePid]).size,3);
  assert.equal(await reserve(one,1,'sak-forklart:200614'),'hold_disabled');
  assert.equal(await count(obs),0);
  for(const role of ['anon','authenticated','service_role']){
    await two.query('SET ROLE '+role);
    try{
      await assert.rejects(reserve(two,1,'sak:200614'),{code:'42501'});
      await assert.rejects(two.query('SELECT * FROM '+schema+'.attempts'),{code:'42501'});
      await assert.rejects(two.query('UPDATE '+schema+'.control SET enabled=true'),{code:'42501'});
    }finally{await two.query('RESET ROLE');}
  }

  await reset(obs);
  for(const alias of ['sak:0200614','sak:200614\n','SAK:200614','horing:10006048','sak-forklart:0','sak:200614 '])
    assert.equal(await reserve(one,1,alias),'hold_invalid');
  await obs.query('INSERT INTO '+schema+'.legacy_case_locks VALUES ($1,$2)',['200614',A]);
  assert.equal(await reserve(one,1,'sak:200614'),'hold_case_locked');
  assert.equal(await reserve(two,2,'sak-forklart:200614'),'hold_case_locked');

  await reset(obs);
  assert.deepEqual(await blockedRace(obs,one,two,
    ()=>reserve(one,10,'sak:200614'),()=>reserve(two,11,'sak-forklart:200614')),
    ['reserved','hold_case_locked']);
  assert.equal(await count(obs),1);
  await reset(obs,9,5);
  assert.deepEqual(await blockedRace(obs,one,two,
    ()=>reserve(one,12,'sak:200614'),()=>reserve(two,13,'sak-forklart:200610')),
    ['reserved','hold_budget']);
  assert.equal(await count(obs),1);

  await reset(obs);
  assert.deepEqual(await blockedRace(obs,one,two,
    ()=>reserve(one,14,'sak-forklart:200614'),()=>reserve(two,14,'sak-forklart:200614')),
    ['reserved','existing_reserved']);
  assert.equal(await reserve(two,14,'sak-forklart:200614',B),'hold_request_conflict');
  assert.equal(await count(obs),1);
  assert.deepEqual(await blockedRace(obs,one,two,
    ()=>dispatch(one,14),()=>dispatch(two,14)),['dispatch_once','existing_dispatched']);
  assert.equal((await row(obs,14)).state,'dispatched');

  // Transaction rollback lets the blocked different case consume last slot.
  await reset(obs,9,5);
  assert.deepEqual(await blockedRace(obs,one,two,
    ()=>reserve(one,15,'sak:200614'),()=>reserve(two,16,'sak-forklart:200610'),'ROLLBACK'),
    ['reserved','reserved']);
  assert.equal(await count(obs),1);
  assert.equal(await row(obs,15),undefined);
  assert.equal((await row(obs,16)).state,'reserved');

  // Uncommitted connection disconnect rolls back; verify the actual blocked
  // backend observed it and the journal persists committed dispatch on reconnect.
  await reset(obs,9,5);
  await one.query('BEGIN');
  assert.equal(await reserve(one,17,'sak:200614'),'reserved');
  let settled=false;
  const contender=reserve(two,18,'sak:200610').then(v=>({ok:true,value:v}),error=>({ok:false,error})).finally(()=>{settled=true;});
  try{
    await waitBlocked(obs,two,one,()=>settled);
    await close(one);
    const result=await contender;
    if(!result.ok)throw result.error;
    assert.equal(result.value,'reserved');
  }finally{
    if(clients.has(one))await one.query('ROLLBACK').catch(()=>{});
    await contender;
  }
  one=await connect();
  assert.equal(await row(obs,17),undefined);
  assert.equal(await dispatch(two,18),'dispatch_once');
  await close(two);
  const replacement=await connect();
  assert.equal(await dispatch(replacement,18),'existing_dispatched');
  assert.equal((await row(obs,18)).state,'dispatched');

  // Disable wins against blocked reserve and dispatch. Reverse ordering:
  // already committed dispatch stays uncertain, then disable blocks more work.
  for(const mode of ['reserve','dispatch']){
    await reset(obs);
    if(mode==='dispatch')assert.equal(await reserve(one,19,'sak:200614'),'reserved');
    assert.deepEqual(await blockedRace(obs,one,replacement,
      async()=>{await one.query('UPDATE '+schema+'.control SET enabled=false');return 'disabled';},
      ()=>mode==='reserve'?reserve(replacement,19,'sak:200614'):dispatch(replacement,19)),
      ['disabled','hold_disabled']);
    assert.equal((await row(obs,19))?.state,mode==='reserve'?undefined:'reserved');
  }
  await reset(obs);
  assert.equal(await reserve(one,20,'sak:200614'),'reserved');
  assert.deepEqual(await blockedRace(obs,one,replacement,
    ()=>dispatch(one,20),
    async()=>{await replacement.query('UPDATE '+schema+'.control SET enabled=false');return 'disabled';}),
    ['dispatch_once','disabled']);
  assert.equal(await dispatch(replacement,20),'hold_disabled');
  assert.equal(await reconcile(one,20,'unknown'),'unknown');
  assert.equal(await reconcile(one,20,'no_send'),'hold_transition');
  assert.equal(await reconcile(one,20,'drafted',PROOF),'drafted');
  assert.equal(await reconcile(one,20,'unknown'),'existing_drafted');

  // Midnight is Oslo, not UTC. Old uncertain send reserves current-day slot;
  // today-resolved receipt still consumes today slot. Clock cannot regress.
  await reset(obs,0,0,10,1);
  assert.equal(await reserve(one,21,'sak:200614'),'reserved');
  assert.equal(await dispatch(one,21),'dispatch_once');
  assert.equal(await reconcile(one,21,'unknown'),'unknown');
  assert.equal(await reserve(replacement,22,'sak:200610',A,next),'hold_budget');
  assert.equal(await reconcile(one,21,'drafted',PROOF,A,next),'drafted');
  assert.equal(await reserve(replacement,22,'sak:200610',A,today),'hold_clock');
  assert.equal(await reserve(replacement,22,'sak:200610',A,next),'hold_budget');
  assert.equal(await reserve(replacement,22,'sak:200610',A,'2027-01-03T23:01:00Z'),'reserved');

  await reset(obs,0,0,1,1);
  assert.equal(await reserve(one,23,'sak:200614'),'reserved');
  assert.equal(await reconcile(one,23,'no_send'),'no_send');
  assert.equal(await reserve(replacement,24,'sak:200610'),'hold_budget');
  assert.equal(await dispatch(one,23),'existing_no_send');
  await reset(obs);
  await one.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
  assert.equal(await reserve(one,25,'sak:200614'),'hold_isolation');
  await one.query('ROLLBACK');

  console.log('FM-8 reservation: actual independent PostgreSQL backend lock waits, concurrency, rollback, connection replacement, budget, disable and ACL passed.');
  console.log('Not a CMS write, full cutover, app auth, or production concurrency test.');
}finally{
  // Roll back any failed test first so all open transactions release locks.
  await Promise.allSettled([...clients].map(c=>c.query('ROLLBACK')));
  await Promise.allSettled([...clients].map(close));
}
