import assert from 'node:assert/strict';
import { GLITCHTIP_TUNNEL_MAX_BYTES } from '@/lib/glitchtip/dsn';
import { handleGlitchtipTunnelPost } from '@/lib/glitchtip/tunnel';

const SERVER_DSN = 'https://testkey@errors.internal.example.test/42';
const PUBLIC_DSN = 'https://testkey@errors.public.example.test/42';

function buildEnvelope(dsn: string, payloadLine = '{}'): Uint8Array {
  const header = JSON.stringify({ event_id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', dsn });
  return new TextEncoder().encode(`${header}\n${payloadLine}\n`);
}

function postRequest(body: Uint8Array, contentLength?: string): Request {
  const headers = new Headers();
  if (contentLength !== undefined) {
    headers.set('content-length', contentLength);
  }
  return new Request('http://localhost/api/glitchtip-tunnel', {
    method: 'POST',
    headers,
    body: Buffer.from(body),
  });
}

async function run(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const upstreamCalls: { url: string; init?: RequestInit }[] = [];

  try {
    const missing = await handleGlitchtipTunnelPost(postRequest(buildEnvelope(PUBLIC_DSN)), {
      fetchImpl: originalFetch,
      serverDsnRaw: undefined,
      timeoutMs: 3000,
    });
    assert.deepEqual(missing, { kind: 'noop', status: 204 });

    const overHeader = await handleGlitchtipTunnelPost(
      postRequest(new Uint8Array(10), String(GLITCHTIP_TUNNEL_MAX_BYTES + 1)),
      {
        fetchImpl: originalFetch,
        serverDsnRaw: SERVER_DSN,
        timeoutMs: 3000,
      },
    );
    assert.deepEqual(overHeader, { kind: 'error', status: 413 });

    const bigBody = new Uint8Array(GLITCHTIP_TUNNEL_MAX_BYTES + 1);
    bigBody[0] = 0x7b;
    const overBody = await handleGlitchtipTunnelPost(postRequest(bigBody), {
      fetchImpl: originalFetch,
      serverDsnRaw: SERVER_DSN,
      timeoutMs: 3000,
    });
    assert.deepEqual(overBody, { kind: 'error', status: 413 });

    const empty = await handleGlitchtipTunnelPost(postRequest(new Uint8Array(0)), {
      fetchImpl: originalFetch,
      serverDsnRaw: SERVER_DSN,
      timeoutMs: 3000,
    });
    assert.deepEqual(empty, { kind: 'error', status: 400 });

    const badJson = await handleGlitchtipTunnelPost(
      postRequest(new TextEncoder().encode('not-json\n')),
      {
        fetchImpl: originalFetch,
        serverDsnRaw: SERVER_DSN,
        timeoutMs: 3000,
      },
    );
    assert.deepEqual(badJson, { kind: 'error', status: 400 });

    const missingDsn = await handleGlitchtipTunnelPost(
      postRequest(new TextEncoder().encode('{}\n')),
      {
        fetchImpl: originalFetch,
        serverDsnRaw: SERVER_DSN,
        timeoutMs: 3000,
      },
    );
    assert.deepEqual(missingDsn, { kind: 'error', status: 400 });

    const wrongProject = await handleGlitchtipTunnelPost(
      postRequest(buildEnvelope('https://testkey@errors.public.example.test/99')),
      {
        fetchImpl: originalFetch,
        serverDsnRaw: SERVER_DSN,
        timeoutMs: 3000,
      },
    );
    assert.deepEqual(wrongProject, { kind: 'error', status: 403 });

    const wrongKey = await handleGlitchtipTunnelPost(
      postRequest(buildEnvelope('https://otherkey@errors.public.example.test/42')),
      {
        fetchImpl: originalFetch,
        serverDsnRaw: SERVER_DSN,
        timeoutMs: 3000,
      },
    );
    assert.deepEqual(wrongKey, { kind: 'error', status: 403 });

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      upstreamCalls.push({ url: String(input), init });
      return new Response(null, { status: 200 });
    }) as typeof fetch;

    const ok = await handleGlitchtipTunnelPost(postRequest(buildEnvelope(PUBLIC_DSN)), {
      fetchImpl: globalThis.fetch,
      serverDsnRaw: SERVER_DSN,
      timeoutMs: 3000,
    });
    assert.deepEqual(ok, { kind: 'forwarded', status: 200 });
    assert.equal(upstreamCalls.length, 1);
    assert.equal(
      upstreamCalls[0]?.url,
      'https://errors.internal.example.test/api/42/envelope/',
    );
    assert.equal(upstreamCalls[0]?.init?.method, 'POST');
    const forwardHeaders = upstreamCalls[0]?.init?.headers as Record<string, string> | undefined;
    assert.equal(forwardHeaders?.['Content-Type'], 'text/plain;charset=UTF-8');
    assert.ok(
      !JSON.stringify(upstreamCalls).includes('errors.internal.example.test/testkey'),
      'must not leak full DSN in fetch metadata strings checked by tests',
    );

    upstreamCalls.length = 0;
    globalThis.fetch = (async () => new Response(null, { status: 500 })) as typeof fetch;
    const upstreamFail = await handleGlitchtipTunnelPost(postRequest(buildEnvelope(PUBLIC_DSN)), {
      fetchImpl: globalThis.fetch,
      serverDsnRaw: SERVER_DSN,
      timeoutMs: 3000,
    });
    assert.deepEqual(upstreamFail, { kind: 'error', status: 502 });

    globalThis.fetch = (async () => {
      throw new DOMException('The operation was aborted.', 'TimeoutError');
    }) as typeof fetch;
    const timeout = await handleGlitchtipTunnelPost(postRequest(buildEnvelope(PUBLIC_DSN)), {
      fetchImpl: globalThis.fetch,
      serverDsnRaw: SERVER_DSN,
      timeoutMs: 3,
    });
    assert.deepEqual(timeout, { kind: 'error', status: 504 });

    console.log('lib/glitchtip/tunnel.test.ts: ok');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});