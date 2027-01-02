import assert from 'node:assert/strict';
import { searchHearingDocuments, type HearingSearchMeta } from './hearing-rag';
import type { ChatRagClient } from './rag';

const HEARING = '10005933';
const OTHER = '10005934';
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const C = UUID(1), D = UUID(2), C2 = UUID(3), D2 = UUID(4);
const meta: HearingSearchMeta = {
  id: HEARING, title: 'Skriftlig høring', committee: null, deadline: null,
  skriftligInnspillUrl: 'https://www.stortinget.no/',
};
type Row = Record<string, unknown>;
const chunk = (patch: Row = {}): Row => ({
  id: C, issue_id: null, hearing_id: HEARING, hearing_document_id: D,
  document_id: 'horingsprogram:10005933', chunk_index: 0, content: 'Relevant innspill til høringen.\r\nAndre linje.',
  metadata: { document_title: 'Kildetittel', document_kind: 'program', source_url: 'https://www.stortinget.no/metadata' },
  ...patch,
});
const doc = (patch: Row = {}): Row => ({
  id: D, hearing_id: HEARING, title: 'Faktisk høringsprogram', kind: 'horingsprogram',
  source_url: 'https://www.stortinget.no/program', ...patch,
});
const hybrid = (patch: Row = {}): Row => ({
  ...chunk(), score_fused: 0.4, document_title: 'Ikke stol på RPC-tittel',
  source_url: 'https://evil.example/fake', ...patch,
});
const lexical = (patch: Row = {}): Row => ({
  chunk_id: C, hearing_id: HEARING, hearing_document_id: D, document_id: 'horingsprogram:10005933',
  chunk_index: 0, content: 'Relevant innspill til høringen.\r\nAndre linje.', rank: 0.3,
  document_title: 'Ikke stol på RPC-tittel', source_url: 'https://evil.example/fake', ...patch,
});

type Fixture = {
  hybrid?: unknown;
  lexical?: unknown;
  chunks?: unknown;
  documents?: unknown;
  readError?: string;
  missingHybrid?: boolean;
  missingLexical?: boolean;
  indexed?: boolean;
  countError?: boolean;
};

function fixture(f: Fixture = {}) {
  const calls: { fn: string; args: unknown }[] = [];
  const reads: { table: string; fields: string; ids?: unknown; eq?: unknown; is?: unknown; limit?: number }[] = [];
  let metadataCalls = 0;
  const rpc = {
    rpc: async (fn: string, args: unknown) => {
      calls.push({fn, args});
      if (fn === 'search_chunks_hybrid') return f.missingHybrid
        ? { data: null, error: { code: 'PGRST202', message: 'search_chunks_hybrid not in schema' } }
        : { data: f.hybrid ?? [], error: null };
      assert.equal(fn, 'search_hearing_document_chunks_text');
      return f.missingLexical
        ? { data: null, error: { code: 'PGRST202', message: 'search_hearing_document_chunks_text not in schema' } }
        : { data: f.lexical ?? [], error: null };
    },
    from: () => { throw new Error('service RPC client must not perform table reads'); },
  } as unknown as ChatRagClient;
  const client = {
    rpc: () => { throw new Error('session must not call service-only RPC'); },
    from: (table: string) => ({
      select: (fields: string, options?: {head?: boolean}) => {
        const req: typeof reads[number] = { table, fields };
        reads.push(req);
        if (options?.head) return { is: (column: string, value: unknown) => {
          req.is = [column, value];
          return { not: (name: string, operator: string, v: unknown) => {
            assert.deepEqual([name,operator,v],['hearing_document_id','is',null]);
            return { eq: async (column: string, value: string) => {
              req.eq = [column, value];
              return { count: f.countError ? null : f.indexed === false ? 0 : 1,
                error: f.countError ? {message:'count denied'} : null };
            }};
          }};
        }};
        const q = {
          in: (column: string, ids: string[]) => { req.ids = [column, ids]; return q; },
          is: (column: string, value: unknown) => { req.is = [column,value]; return q; },
          eq: (column: string, value: unknown) => { req.eq = [column,value]; return q; },
          limit: async (limit: number) => {
            req.limit = limit;
            return { data: table === 'document_chunks' ? f.chunks ?? [chunk()] : f.documents ?? [doc()],
              error: f.readError === table ? { message:'denied' } : null };
          },
        };
        return q;
      },
    }),
  } as unknown as ChatRagClient;
  return {
    calls, reads, metadataCalls: () => metadataCalls,
    search: (hearingId: string | null = HEARING, limit?: number) => searchHearingDocuments(
      { query: 'relevant innspill', hearingId, client, limit },
      { rpcClient: rpc, resolveMeta: async id => { metadataCalls++; assert.equal(id, HEARING); return meta; } },
    ),
  };
}

async function run() {
  const good = fixture({ hybrid: [hybrid()] });
  const result = await good.search();
  assert.equal(good.calls.length, 1);
  assert.equal(good.calls[0]?.fn, 'search_chunks_hybrid');
  assert.equal((good.calls[0]?.args as Row).filter_hearing_id, HEARING);
  assert.deepEqual(result.hearing, meta);
  assert.equal(result.documentsIndexed, true);
  assert.deepEqual(result.chunks, [{
    chunkId: C, hearingId: HEARING, hearingDocumentId: D, documentId: 'horingsprogram:10005933',
    chunkIndex: 0, content: 'Relevant innspill til høringen.\nAndre linje.', rank: 0.4,
    documentTitle: 'Faktisk høringsprogram', documentKind: 'horingsprogram', sourceUrl: 'https://www.stortinget.no/program',
  }]);
  assert.equal(good.reads.length, 2);
  assert.deepEqual(good.reads[0]?.ids, ['id',[C]]);
  assert.deepEqual(good.reads[0]?.is, ['issue_id',null]);
  assert.deepEqual(good.reads[0]?.eq, ['hearing_id', HEARING]);
  assert.equal(good.reads[0]?.limit, 1);
  assert.deepEqual(good.reads[1]?.ids, ['id',[D]]);
  assert.deepEqual(good.reads[1]?.eq, ['hearing_id', HEARING]);
  assert.equal(good.reads[1]?.limit, 1);

  // Missing/wrong/invalid identities are not reconstructed from request fields.
  for (const invalid of [
    null, 42, [], hybrid({hearing_id: undefined}), hybrid({hearing_id:null}), hybrid({hearing_id:OTHER}),
    hybrid({hearing_id:Number(HEARING)}), hybrid({hearing_id:' '+HEARING}), hybrid({hearing_id:'wrong'}),
    hybrid({id:undefined,chunk_id:C}), hybrid({id:'not-a-uuid'}), hybrid({chunk_id:C2}),
    hybrid({hearing_document_id:undefined}), hybrid({hearing_document_id:'broken'}),
    hybrid({document_id:undefined}), hybrid({document_id:'  '}), hybrid({chunk_index:undefined}), hybrid({chunk_index:-1}),
    hybrid({chunk_index:'0'}),hybrid({chunk_index:0.5}),hybrid({content:{text:'unexpected'}}),
    hybrid({content:' '}),hybrid({issue_id:undefined}),hybrid({issue_id: '200614'}),
  ]) {
    const f = fixture({hybrid:[invalid],lexical:[lexical()]});
    const r = await f.search();
    assert.equal(f.calls.length,2,JSON.stringify(invalid));
    assert.equal(r.chunks.length,1,JSON.stringify(invalid));
    assert.equal(r.chunks[0]?.rank,0.3);
  }

  for (const invalid of [
    null, lexical({hearing_id:undefined}), lexical({hearing_id:OTHER}), lexical({hearing_id:12}),
    lexical({chunk_id:undefined}), lexical({chunk_id:'broken'}),lexical({id:C2}),
    lexical({hearing_document_id:null}),lexical({document_id:null}),lexical({chunk_index:'0'}),
    lexical({issue_id:'200614'}),lexical({content:42}),
  ]) {
    const f=fixture({lexical:[invalid],missingHybrid:true});
    assert.equal((await f.search()).chunks.length,0,JSON.stringify(invalid));
  }

  // Even a currently returned RPC row must bind exact current chunk text/identity,
  // and the associated document itself must belong to the hearing.
  for (const bad of [
    {chunks: []}, {chunks:[chunk({id:C2})]}, {chunks:[chunk({hearing_id:OTHER})]},
    {chunks:[chunk({issue_id:'200614'})]}, {chunks:[chunk({issue_id:undefined})]},
    {chunks:[chunk({hearing_document_id:D2})]}, {chunks:[chunk({document_id:'different'})]},
    {chunks:[chunk({chunk_index:1})]}, {chunks:[chunk({content:'A changed body'})]},
    {chunks:[chunk(),chunk()]}, {documents:[]}, {documents:[doc({id:D2})]},
    {documents:[doc({hearing_id:OTHER})]}, {documents:[doc(),doc()]},
    {readError:'document_chunks'}, {readError:'hearing_documents'},
  ]) {
    const f = fixture({hybrid:[hybrid()], lexical:[lexical()], ...bad});
    const r = await f.search();
    assert.equal(r.chunks.length,0,JSON.stringify(bad));
    assert.equal(f.calls.length,2);
    assert.equal(r.documentsIndexed,true);
    assert.match(r.note ?? '',/Kunne ikke bekrefte/);
  }

  // Duplicate IDs or conflicting positions cannot be returned twice or choose
  // an arbitrary competing chunk identity.
  for (const data of [[hybrid(),hybrid()], [hybrid(),hybrid({content:'different'})],
    [hybrid(),hybrid({id:C2})]]) {
    const f = fixture({hybrid:data, lexical:[]});
    assert.equal((await f.search()).chunks.length,0);
  }

  // Global search remains lexical-only and verifies each hearing independently.
  const otherChunk = chunk({id:C2,hearing_id:OTHER,hearing_document_id:D2,document_id:'other',content:'Annen høring'});
  const otherDoc = doc({id:D2,hearing_id:OTHER,source_url:'https://www.stortinget.no/other'});
  const f = fixture({lexical:[lexical(),lexical({chunk_id:C2,hearing_id:OTHER,hearing_document_id:D2,document_id:'other',content:'Annen høring'}),
    lexical({chunk_id:UUID(5),hearing_id:undefined})],
    chunks:[chunk(),otherChunk],documents:[doc(),otherDoc]});
  const global = await f.search(null);
  assert.deepEqual(f.calls.map(c=>c.fn),['search_hearing_document_chunks_text']);
  assert.equal((f.calls[0]?.args as Row).p_hearing_id,null);
  assert.equal(global.hearing,null);
  assert.deepEqual(global.chunks.map(c=>c.hearingId),[HEARING,OTHER]);
  assert.equal(f.metadataCalls(),0);
  assert.equal(f.reads[0]?.eq,undefined);
  assert.equal(f.reads[1]?.eq,undefined);

  for (const badUrl of ['javascript:alert(1)','file:///etc/passwd','https://user:pass@example.com','not a url',{}]) {
    const f = fixture({hybrid:[hybrid()],documents:[doc({source_url:badUrl})]});
    assert.equal((await f.search()).chunks[0]?.sourceUrl,null);
  }
  // Preserve lexical same-row source fallback only when document URL is null.
  const fallback = fixture({lexical:[lexical()],missingHybrid:true,documents:[doc({source_url:null})]});
  assert.equal((await fallback.search()).chunks[0]?.sourceUrl,'https://www.stortinget.no/metadata');
  assert.equal((await fixture({hybrid:[hybrid()],documents:[doc({source_url:null})]}).search()).chunks[0]?.sourceUrl,null);

  const invalidRequest=fixture({hybrid:[hybrid()]});
  assert.equal((await invalidRequest.search('not-a-hearing')).chunks.length,0);
  assert.equal(invalidRequest.calls.length,0);
  assert.equal(invalidRequest.metadataCalls(),0);
  const missing=fixture({missingHybrid:true,missingLexical:true,indexed:false});
  assert.equal((await missing.search()).documentsIndexed,false);
  const invalidMissing=fixture({hybrid:[hybrid({hearing_id:undefined})],missingLexical:true,indexed:false});
  const uncertain=await invalidMissing.search();
  assert.equal(uncertain.documentsIndexed,null);
  assert.match(uncertain.note ?? '',/Kunne ikke bekrefte/);
  assert.ok(!uncertain.note?.includes('ikke indeksert'));
  const unavailable=fixture({hybrid:[hybrid()],lexical:[lexical()],readError:'document_chunks',countError:true});
  const held=await unavailable.search();
  assert.equal(held.documentsIndexed,null);
  assert.match(held.note ?? '',/Kunne ikke bekrefte/);
  const indexedMissing=fixture({missingHybrid:true,missingLexical:true});
  const indexedUnknown=await indexedMissing.search();
  assert.equal(indexedUnknown.documentsIndexed,true);
  assert.match(indexedUnknown.note ?? '',/Kunne ikke bekrefte/);
  const empty=fixture({hybrid:[],lexical:[],indexed:false});
  assert.equal((await empty.search()).documentsIndexed,false);

  const globalEmpty=fixture({lexical:[]});
  const globalEmptyResult=await globalEmpty.search(null);
  assert.equal(globalEmptyResult.documentsIndexed,null);
  assert.equal(globalEmptyResult.note,'Fant ingen dokumentutdrag som matcher søket.');
  assert.equal(globalEmptyResult.guidance,null);
  assert.equal(globalEmpty.reads.length,0);
  assert.equal(globalEmpty.metadataCalls(),0);
  const globalMissing=fixture({missingLexical:true});
  const globalUnavailable=await globalMissing.search(null);
  assert.equal(globalUnavailable.documentsIndexed,null);
  assert.match(globalUnavailable.note ?? '',/Kunne ikke bekrefte/);
  assert.equal(globalMissing.reads.length,0);

  const largeLimit=fixture({hybrid:[hybrid()]});
  assert.equal((await largeLimit.search(HEARING,Number.MAX_SAFE_INTEGER)).chunks.length,1);
  assert.equal((largeLimit.calls[0]?.args as Row).match_count,24);
  assert.equal(largeLimit.reads[0]?.limit,1);
  const largeGlobal=fixture({lexical:[lexical()]});
  await largeGlobal.search(null,100000);
  assert.equal((largeGlobal.calls[0]?.args as Row).p_match_count,24);
  const overReturned=fixture({hybrid:Array.from({length:25},(_,i)=>hybrid({id:UUID(100+i)})),lexical:[]});
  const oversized=await overReturned.search(HEARING,1000);
  assert.equal(oversized.chunks.length,0);
  assert.equal(overReturned.reads.filter(r=>r.ids).length,0);
}

void run().then(()=>console.log('chat/hearing-rag.provenance.test.ts: ok')).catch(error=>{console.error(error);process.exitCode=1;});
