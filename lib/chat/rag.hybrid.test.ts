import assert from 'node:assert/strict';
import {
  isMissingSearchChunksHybridRpcError,
  isMissingSearchIssuesFtsRpcError,
} from '@/lib/chat/rag-rpc-error';
import {
  mapHybridChunkRow,
  bindSemanticChunkRows,
  loadVerifiedSemanticChunks,
  type ChatRagClient,
  mergeChunks,
  primaryChunksFromHybridAttempt,
  primaryIssuesFromFtsAttempt,
  shouldFallbackToLegacyChunks,
  shouldFallbackToLegacyIssueSearch,
  type ChatDocumentChunk,
  type ChatIssueHit,
} from './rag';

async function main() {
  assert.equal(
    isMissingSearchIssuesFtsRpcError({
      code: 'PGRST202',
      message: 'Could not find the function public.search_issues_fts',
    }),
    true,
  );
  assert.equal(
    isMissingSearchChunksHybridRpcError({
      message: 'Could not find the function public.search_chunks_hybrid',
    }),
    true,
  );
  assert.equal(
    isMissingSearchIssuesFtsRpcError({ message: 'permission denied for function search_issues_fts' }),
    false,
  );
  assert.equal(
    isMissingSearchIssuesFtsRpcError({
      code: '42883',
      message: 'function search_issues_fts() does not exist',
    }),
    true,
  );
  assert.equal(isMissingSearchIssuesFtsRpcError(null), false);
  assert.equal(isMissingSearchIssuesFtsRpcError({ message: 'timeout' }), false);

  const mapped = mapHybridChunkRow({
    document_id: 'doc-1',
    chunk_index: 3,
    content: '  Tekst om barnehage.  ',
    document_title: 'Innstilling',
    document_kind: 'innstilling',
    source_url: 'https://www.stortinget.no/no/Saker-og-publikasjoner/',
    score_fused: 0.032,
    score_lexical: 0.12,
  });
  assert.ok(mapped);
  assert.equal(mapped!.documentId, 'doc-1');
  assert.equal(mapped!.chunkIndex, 3);
  assert.equal(mapped!.content, 'Tekst om barnehage.');
  assert.equal(mapped!.documentTitle, 'Innstilling');
  assert.equal(mapped!.sourceUrl, 'https://www.stortinget.no/no/Saker-og-publikasjoner/');
  assert.equal(mapped!.rank, 0.032);

  assert.equal(mapHybridChunkRow({ document_id: '', content: 'x' }), null);
  const exactHybrid = { issue_id: '105663', hearing_document_id: null, document_id: 'refs-shared', chunk_index: 65, content: 'Et dokumentutdrag' };
  assert.ok(mapHybridChunkRow(exactHybrid, '105663'));
  assert.equal(mapHybridChunkRow({...exactHybrid, issue_id: '103474'}, '105663'), null);
  assert.equal(mapHybridChunkRow({...exactHybrid, hearing_document_id: 'hearing'}, '105663'), null);
  assert.equal(mapHybridChunkRow({document_id:'refs-shared',content:'no case'}, '105663'), null);

  const hit = { id:'11111111-1111-4111-8111-111111111111', documentId:'refs-shared', chunkIndex:65, content:'Et dokumentutdrag', similarity:0.6 };
  const right = { id:hit.id, ...exactHybrid, metadata:{document_title:'Riktig sak',document_kind:'referat',source_url:'https://www.stortinget.no/sak-105663'} };
  const unrelated = { ...right, id:'22222222-2222-4222-8222-222222222222', issue_id:'103474', metadata:{document_title:'Feil sak',source_url:'https://www.stortinget.no/sak-103474'} };
  const result = bindSemanticChunkRows('105663', [hit], [unrelated, right]);
  assert.equal(result.length, 1);
  assert.equal(result[0].documentTitle, 'Riktig sak');
  assert.equal(result[0].sourceUrl, 'https://www.stortinget.no/sak-105663');
  for (const bad of [
    {...right,issue_id:'103474'}, {...right,document_id:'refs-other'}, {...right,chunk_index:64},
    {...right,content:'Ny tekst på samme posisjon'}, {...right,hearing_document_id:'hearing'},
  ]) assert.deepEqual(bindSemanticChunkRows('105663',[hit],[bad]), []);
  assert.deepEqual(bindSemanticChunkRows('105663',[hit],[unrelated]), []);
  assert.deepEqual(bindSemanticChunkRows('105663',[hit],[right,right]), []);
  assert.equal(bindSemanticChunkRows('105663',[hit,hit],[right]).length,1);
  const samePrimary = {documentId:hit.documentId,chunkIndex:hit.chunkIndex,content:hit.content,sourceUrl:'https://www.stortinget.no/verified'};
  assert.equal(bindSemanticChunkRows('105663',[hit],[{...right,metadata:{source_url:'javascript:alert(1)'}}],[samePrimary])[0].sourceUrl,samePrimary.sourceUrl);
  assert.equal(bindSemanticChunkRows('105663',[hit],[{...right,metadata:null}],[{...samePrimary, content:'Gammel tekst'}])[0].sourceUrl,null);
  const queryCalls: unknown[] = [];
  const builder = {
    select: (cols: string) => { queryCalls.push(['select',cols]); return builder; },
    eq: (field:string,value:string) => { queryCalls.push(['eq',field,value]); return builder; },
    in: (field:string,values:string[]) => { queryCalls.push(['in',field,values]); return builder; },
    is: (field:string,value:null) => { queryCalls.push(['is',field,value]); return builder; },
    limit: async (count:number) => { queryCalls.push(['limit',count]); return {data:[right],error:null}; },
  };
  const readClient = {from(table:string) { queryCalls.push(['from',table]); return builder; }} as unknown as ChatRagClient;
  assert.deepEqual(await loadVerifiedSemanticChunks(readClient,'105663',[hit],[]),result);
  assert.deepEqual(queryCalls, [
    ['from','document_chunks'],
    ['select','id, issue_id, document_id, chunk_index, content, metadata, hearing_document_id'],
    ['eq','issue_id','105663'],['in','id',[hit.id]],['is','hearing_document_id',null],['limit',1],
  ]);
  const offline = {from() { throw new Error('offline'); }} as unknown as ChatRagClient;
  assert.deepEqual(await loadVerifiedSemanticChunks(offline,'105663',[hit],[]),[]);
  queryCalls.length = 0;
  assert.deepEqual(await loadVerifiedSemanticChunks(readClient,'105663',[],[]),[]);
  assert.deepEqual(queryCalls,[]);



  const a: ChatDocumentChunk = {
    documentId: 'd1',
    chunkIndex: 1,
    content: 'a',
    sourceUrl: 'https://example.com/a',
  };
  const b: ChatDocumentChunk = {
    documentId: 'd1',
    chunkIndex: 2,
    content: 'b',
    sourceUrl: 'https://example.com/b',
  };
  const merged = mergeChunks([a], [b], 4);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].sourceUrl, 'https://example.com/a');

  assert.equal(shouldFallbackToLegacyChunks(null), true);
  assert.equal(shouldFallbackToLegacyChunks([]), false);
  assert.equal(shouldFallbackToLegacyChunks([a]), false);

  let legacyCalls = 0;
  const legacy = async () => {
    legacyCalls += 1;
    return [b];
  };
  assert.deepEqual(await primaryChunksFromHybridAttempt(null, legacy), [b]);
  assert.equal(legacyCalls, 1);
  assert.deepEqual(await primaryChunksFromHybridAttempt([], legacy), []);
  assert.equal(legacyCalls, 1);
  assert.deepEqual(await primaryChunksFromHybridAttempt([a], legacy), [a]);
  assert.equal(legacyCalls, 1, 'legacy must not run when hybrid has chunks');

  const issueHit: ChatIssueHit = {
    id: '1',
    title: 'Innvandringsloven',
    summary: null,
    henvisning: null,
    ferdigbehandlet: null,
  };
  assert.equal(shouldFallbackToLegacyIssueSearch(null), true);
  assert.equal(shouldFallbackToLegacyIssueSearch([]), true);
  assert.equal(shouldFallbackToLegacyIssueSearch([issueHit]), false);

  let legacyIssueCalls = 0;
  const legacyIssues = async () => {
    legacyIssueCalls += 1;
    return [issueHit];
  };
  assert.deepEqual(await primaryIssuesFromFtsAttempt(null, legacyIssues), [issueHit]);
  assert.deepEqual(await primaryIssuesFromFtsAttempt([], legacyIssues), [issueHit]);
  assert.equal(legacyIssueCalls, 2);
  assert.deepEqual(await primaryIssuesFromFtsAttempt([issueHit], legacyIssues), [issueHit]);
  assert.equal(legacyIssueCalls, 2, 'legacy issue search must not run when FTS has hits');

  console.log('chat/rag.hybrid.test.ts: ok');
}

void main();
