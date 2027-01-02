import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite/vector';

const sql = readFileSync(new URL('../../docs/architecture/embedding-model-cohort-retrieval-review.sql', import.meta.url), 'utf8');
assert.match(sql, /NOT A SUPABASE MIGRATION/);
assert.doesNotMatch(sql, /^(?:CREATE|ALTER|UPDATE|DELETE|DROP|INSERT|TRUNCATE)\s/im);

type Hit = {
  id: string; issue_id: string | null; hearing_id: string | null; document_id: string;
  chunk_index: number; score_lexical: number | null; score_semantic: number | null;
  semantic_space_id: string | null; semantic_model_tag: string | null; score_fused: string | number;
};
const A = 'verified-fixture-A', B = 'unverified-fixture-B';
const TAG_A = 'synthetic-model-A', TAG_B = 'synthetic-model-B';
const queryVector = '[1,0,0]';
const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

async function run() {
  const db = new PGlite({ extensions: { vector } });
  try {
    // Truly local in-memory vector(3); no network, environment DB URL or model.
    await db.exec(`CREATE EXTENSION vector;
      CREATE TABLE review_verified_cohorts(space_id text PRIMARY KEY, stored_model_tag text UNIQUE NOT NULL, verified boolean NOT NULL);
      CREATE TABLE review_chunks(
        id text PRIMARY KEY, issue_id text, hearing_id text, hearing_document_id text,
        document_id text NOT NULL, chunk_index int NOT NULL, content text NOT NULL, exact_text_hash text NOT NULL,
        embedding_v2 vector(3), embedding_v2_model text, embedding_v2_status text
      );`);
    await db.query('INSERT INTO review_verified_cohorts VALUES ($1,$2,true),($3,$4,false)', [A,TAG_A,B,TAG_B]);
    type Fixture = [string, string | null, string | null, string | null, string, number, string, string | null, string | null, string];
    const fixtures: Fixture[] = [
      ['valid','issue-a',null,null,'doc-a',0,'Unrelated but correct semantic space','[0.8,0.6,0]',TAG_A,'ready'],
      ['wrong-nearest','issue-a',null,null,'doc-b',0,'Wrong space, artificially identical vector','[1,0,0]',TAG_B,'ready'],
      ['same-text-wrong-space','issue-a',null,null,'doc-a',1,'Unrelated but correct semantic space','[1,0,0]',TAG_B,'ready'],
      ['wrong-lexical','issue-a',null,null,'doc-c',0,'Høringsfrist kilde','[1,0,0]',TAG_B,'ready'],
      ['unknown-lexical','issue-a',null,null,'doc-d',0,'Høringsfrist kilde','[1,0,0]',null,'ready'],
      ['blank-lexical','issue-a',null,null,'doc-e',0,'Høringsfrist kilde','[1,0,0]','','ready'],
      ['alias-lexical','issue-a',null,null,'doc-f',0,'Høringsfrist kilde','[1,0,0]','SYNTHETIC-MODEL-A','ready'],
      ['pending-lexical','issue-a',null,null,'doc-g',0,'Høringsfrist kilde','[1,0,0]',TAG_A,'pending'],
      ['failed-lexical','issue-a',null,null,'doc-h',0,'Høringsfrist kilde','[1,0,0]',TAG_A,'failed'],
      ['missing-vector-lexical','issue-a',null,null,'doc-i',0,'Høringsfrist kilde',null,TAG_A,'ready'],
      ['other-issue','issue-b',null,null,'doc-a',0,'Unrelated but correct semantic space','[1,0,0]',TAG_A,'ready'],
      ['hearing-valid',null,'hearing-a','hd-1','document-hearing',0,'Høring pågående','[0.9,0.43589,0]',TAG_A,'ready'],
      ['hearing-wrong',null,'hearing-a','hd-2','document-hearing',0,'Høring pågående','[1,0,0]',TAG_B,'ready'],
      ['other-hearing',null,'hearing-b','hd-3','document-hearing',0,'Høring pågående','[1,0,0]',TAG_A,'ready'],
    ];
    for (const [id,issue,hearing,hd,document,index,content,embedding,tag,status] of fixtures) {
      await db.query('INSERT INTO review_chunks VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::vector(3),$10,$11)', [
        id,issue,hearing,hd,document,index,content,sha(content),embedding,tag,status,
      ]);
    }
    const search = async (args: {
      vector?: string | null; space?: string | null; text?: string | null; issue?: string | null; hearing?: string | null; limit?: number;
    } = {}) => (await db.query<Hit>(sql,[args.vector === undefined ? queryVector : args.vector,
      args.space === undefined ? A : args.space,args.text ?? null,
      args.issue === undefined ? 'issue-a' : args.issue,args.hearing ?? null,args.limit ?? 24])).rows;

    // Old predicate: top wrong model wins. Postfiltering after LIMIT silently loses valid source.
    const naive = (await db.query<{id:string;embedding_v2_model:string}>(
      'SELECT id,embedding_v2_model FROM review_chunks WHERE issue_id=$1 AND embedding_v2 IS NOT NULL AND embedding_v2_status=\'ready\' ORDER BY embedding_v2 <=> $2::vector(3),id LIMIT 1',
      ['issue-a',queryVector])).rows;
    assert.equal(naive.length,1);
    assert.notEqual(naive[0]?.embedding_v2_model,TAG_A);
    assert.deepEqual(naive.filter(row=>row.embedding_v2_model===TAG_A),[]);
    const correct = await search({limit:1});
    assert.equal(correct[0]?.id,'valid');
    assert.equal(correct[0]?.semantic_space_id,A);
    assert.equal(correct[0]?.semantic_model_tag,TAG_A);
    assert.ok(Math.abs((correct[0]?.score_semantic ?? 0)-0.8)<1e-6);

    const mixed = await search({text:'Høringsfrist'});
    assert.deepEqual(mixed.filter(row=>row.score_semantic!==null).map(row=>row.id),['valid']);
    const onlyLex = mixed.filter(row=>row.score_lexical!==null);
    assert.deepEqual(onlyLex.map(row=>row.id).sort(), [
      'wrong-lexical','unknown-lexical','blank-lexical','alias-lexical','pending-lexical','failed-lexical','missing-vector-lexical',
    ].sort());
    assert.ok(onlyLex.every(row=>row.score_semantic===null&&row.semantic_model_tag===null&&row.semantic_space_id===null));
    for (const space of [null,'','invented-space',B]) {
      const unknown = await search({space,text:'Høringsfrist'});
      assert.deepEqual(unknown.map(row=>row.id).sort(),onlyLex.map(row=>row.id).sort());
      assert.ok(unknown.every(row=>row.score_semantic===null&&row.score_lexical!==null));
      assert.deepEqual(await search({space}),[]);
    }
    const noVector = await search({vector:null,text:'Høringsfrist'});
    assert.deepEqual(noVector.map(row=>row.id).sort(),onlyLex.map(row=>row.id).sort());
    assert.ok(noVector.every(row=>row.semantic_model_tag===null));
    const global = await search({issue:null});
    assert.deepEqual(global.map(row=>row.id),['other-issue','valid']);
    assert.ok(global.every(row=>row.hearing_id===null&&row.semantic_model_tag===TAG_A));
    const hearing = await search({issue:null,hearing:'hearing-a',text:'Høring'});
    assert.deepEqual(hearing.map(row=>row.id).sort(),['hearing-valid','hearing-wrong']);
    assert.equal(hearing.find(row=>row.id==='hearing-wrong')?.score_semantic,null);
    assert.ok(hearing.every(row=>row.hearing_id==='hearing-a'&&row.issue_id===null));
    assert.deepEqual(await search({issue:'issue-a',hearing:'hearing-a'}),[]);
    // Same bytes do not make different artifact spaces comparable.
    const sameBytes = (await db.query<{distinct_hashes:number;distinct_models:number}>(
      "SELECT count(DISTINCT exact_text_hash)::int AS distinct_hashes,count(DISTINCT embedding_v2_model)::int AS distinct_models FROM review_chunks WHERE id IN ('valid','same-text-wrong-space')"
    )).rows[0];
    assert.deepEqual(sameBytes,{distinct_hashes:1,distinct_models:2});
    // Aside from the in-memory fixture, this review query made no writes.
    const remaining = (await db.query<{n:number}>('SELECT count(*)::int AS n FROM review_chunks')).rows[0];
    assert.equal(remaining?.n,fixtures.length);
  } finally {
    await db.close();
  }
  console.log('embedding model cohort review: isolated pgvector exact candidate ranking passed');
}
void run().catch(error=>{console.error(error);process.exitCode=1;});
