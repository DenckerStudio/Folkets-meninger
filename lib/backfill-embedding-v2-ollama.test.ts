import assert from 'node:assert/strict';
import {
  buildEmbedApiUrl,
  checkEmbedUrlsAtStartup,
  isChatQueryEmbedUrl,
} from './backfill-embedding-v2/urls';
import {
  LMSTUDIO_DEPRECATED_MESSAGE,
  parseBackfillProvider,
  requireBackfillUrl,
} from './backfill-embedding-v2/provider';
import { buildSaveRows, fetchEmbedBatch, formatVectorForRpc, validateEmbeddingVector } from './backfill-embedding-v2/embed-batch';
import { fetchOllamaEmbedBatch, fetchOllamaEmbedVectors } from './backfill-embedding-v2/ollama-embed';

function vec(dim: number): number[] {
  return Array.from({ length: dim }, (_, i) => i / Math.max(dim, 1));
}

async function main(): Promise<void> {
  assert.equal(parseBackfillProvider(undefined), 'ollama');
  assert.equal(parseBackfillProvider('ollama'), 'ollama');
  assert.throws(() => parseBackfillProvider('lmstudio'), (err: Error) => {
    return err.message === LMSTUDIO_DEPRECATED_MESSAGE;
  });

  assert.equal(
    buildEmbedApiUrl('http://ollama-host.example.invalid:11435'),
    'http://ollama-host.example.invalid:11435/api/embed',
  );
  assert.equal(
    buildEmbedApiUrl('http://ollama-host.example.invalid:11435/api/embed'),
    'http://ollama-host.example.invalid:11435/api/embed',
  );

  assert.equal(isChatQueryEmbedUrl('http://h:11435', 'http://other:11435'), true);
  const chat = checkEmbedUrlsAtStartup('http://h:11435', 'http://h:11435', undefined);
  assert.equal(chat.busyPauseDefault, true);

  const legacy = checkEmbedUrlsAtStartup('http://legacy-gpu:11434', '', undefined);
  assert.equal(legacy.chatInstance, false);
  assert.equal(legacy.busyPauseDefault, false);

  const good = vec(1024);
  assert.ok(validateEmbeddingVector({ embedding: good }));
  assert.equal(validateEmbeddingVector({ embedding: vec(768) }), null);

  const vectors1024 = [vec(1024)];
  const fetchImpl = async () =>
    new Response(JSON.stringify({ embeddings: vectors1024 }), { status: 200 });

  const res = await fetchOllamaEmbedVectors('http://ollama-host.example.invalid:11435', ['x'], {
    fetchImpl,
  });
  assert.equal(res.vectors[0].length, 1024);

  let dimMsg = '';
  const badFetch = async () =>
    new Response(JSON.stringify({ embeddings: [vec(768)] }), { status: 200 });
  try {
    await fetchOllamaEmbedVectors('http://ollama-host.example.invalid:11435', ['x'], {
      fetchImpl: badFetch,
    });
  } catch (err) {
    dimMsg = err instanceof Error ? err.message : String(err);
  }
  assert.match(dimMsg, /1024/);
  assert.match(dimMsg, /768/);

  // Reject malformed/ambiguous responses and float32-invalid cosine vectors
  // both on backfill response and the last boundary before saving to pgvector.
  for (const bad of [
    Array(1024).fill(0), Array(1024).fill(1e-30), Array(1024).fill(1e39),
    Array(1024).fill(1e19), [NaN, ...good.slice(1)], [Infinity, ...good.slice(1)],
    ['0.1', ...good.slice(1)], [null, ...good.slice(1)], [true, ...good.slice(1)],
  ]) {
    assert.equal(validateEmbeddingVector({ embedding: bad }), null);
    assert.equal(validateEmbeddingVector({ embeddings: [bad] }), null);
    assert.throws(() => formatVectorForRpc(bad as number[]), /ugyldig/);
    assert.throws(() => buildSaveRows([{ id: 'a', content: 'x' }], new Map([['a', bad as number[]]])), /ugyldig/);
  }
  assert.equal(validateEmbeddingVector({ embeddings: [good, good] }), null);
  assert.equal(validateEmbeddingVector({ embeddings: [], embedding: good }), null);
  assert.equal(validateEmbeddingVector({ embeddings: [good], embedding: good }), null);
  assert.deepEqual(validateEmbeddingVector({ embeddings: [good] }), good);

  const backend = 'http://ollama-host.example.invalid:11435';
  const inputRows = [{ id: 'a', content: 'x' }, { id: 'b', content: 'y' }];
  const validBatchFetch = async () => new Response(JSON.stringify({ embeddings: [good, good.map(x => -x)] }));
  const validBatch = await fetchOllamaEmbedBatch(backend, inputRows, { fetchImpl: validBatchFetch });
  assert.deepEqual(validBatch.vectors.get('a'), good);
  assert.deepEqual(validBatch.vectors.get('b'), good.map(x => -x).map(x => x === 0 ? 0 : x));
  assert.equal(buildSaveRows(inputRows, validBatch.vectors).length, 2);
  assert.throws(() => buildSaveRows(inputRows, new Map([['a', good]])), /feil antall/);
  assert.throws(() => buildSaveRows(inputRows, new Map([['a', good], ['c', good]])), /Mangler/);
  assert.throws(() => buildSaveRows([inputRows[0]], new Map([['a', good], ['b', good]])), /feil antall/);
  const duplicateRows = [inputRows[0], { id: 'a', content: 'different text' }];
  let calls = 0;
  const countedFetch = async () => { calls += 1; return validBatchFetch(); };
  await assert.rejects(fetchOllamaEmbedBatch(backend, duplicateRows, { fetchImpl: countedFetch }), /duplikate/);
  await assert.rejects(fetchEmbedBatch(backend, duplicateRows, { fetchImpl: countedFetch }), /duplikate/);
  assert.equal(calls, 0);
  assert.throws(() => buildSaveRows(duplicateRows, new Map([['a', good]])), /duplikate/);
  for (const payload of [
    null, { embeddings: [good] }, { embeddings: [good, good, good] },
    { embeddings: [good, good], embedding: good },
    { embeddings: [good, Array(1024).fill(0)] },
  ]) {
    const badBatchFetch = async () => new Response(JSON.stringify(payload));
    await assert.rejects(fetchOllamaEmbedBatch(backend, inputRows, { fetchImpl: badBatchFetch }), /feil antall|Ugyldig/);
    await assert.rejects(fetchEmbedBatch(backend, inputRows, { fetchImpl: badBatchFetch }), /feil antall|Ugyldig/);
  }

  assert.throws(() => requireBackfillUrl('ollama', ''));

  console.log('backfill-embedding-v2-ollama.test.ts: ok');
}

void main();
