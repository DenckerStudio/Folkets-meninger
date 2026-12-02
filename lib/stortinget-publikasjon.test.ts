import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchPublikasjonHtml } from './stortinget-publikasjon';

const EXPORT_ID = 'test-publikasjon-115';

describe('fetchPublikasjonHtml', () => {
  it('returnerer null når fetch svarer 404', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('not found', { status: 404 });

    try {
      const result = await fetchPublikasjonHtml(EXPORT_ID);
      assert.equal(result, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('returnerer parsert HTML når fetch svarer 200', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response('<p>Hei</p>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    });

    try {
      const result = await fetchPublikasjonHtml(EXPORT_ID);
      assert.ok(result);
      assert.equal(result.mimeType, 'text/html');
      assert.match(result.plainText, /Hei/);
      assert.ok(result.displayHtml.length > 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('returnerer null og gjenoppretter fetch når fetch kaster', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new Error('nettverksfeil');
    };

    try {
      const result = await fetchPublikasjonHtml(EXPORT_ID);
      assert.equal(result, null);
    } finally {
      globalThis.fetch = originalFetch;
    }

    assert.equal(globalThis.fetch, originalFetch);
  });
});