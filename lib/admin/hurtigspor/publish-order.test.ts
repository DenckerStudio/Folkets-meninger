import assert from 'node:assert/strict';
import type { HurtigsporGeneratedContent } from '@/lib/admin/hurtigspor/types';
import {
  orchestrateHurtigsporPublish,
  type PublishOrchestrationDeps,
} from '@/lib/admin/hurtigspor/publish-orchestration';

const sampleContent: HurtigsporGeneratedContent = {
  schema: 'fm-hurtigspor-content-v1',
  blogTitle: 'Testlov vedtatt',
  blogExcerpt: 'Første setning.',
  blogBodyMd: 'Første setning.\n\nKilde: [primærkilde](https://example.com/a)',
  xText: 'x',
  blueskyText: 'b',
  usedAiSmoothing: false,
  templateFallback: true,
  primarySourceUrl: 'https://www.regjeringen.no/no/aktuelt/test/id1/',
  optionalSakUrl: null,
};

async function run(): Promise<void> {
  const calls: string[] = [];

  const result = await orchestrateHurtigsporPublish({
    content: sampleContent,
    factReceiptText: '{}',
    editorKey: 'test-key',
    postizEnabled: true,
    deps: {
      normalizeBlogSlug: (title: string) => title.toLowerCase().replace(/\s+/g, '-'),
      createDraft: async () => ({
        ok: true,
        id: 'cms-1',
        slug: 'testlov-vedtatt',
      }),
      patchPost: async () => {
        calls.push('cms');
        return { ok: true, doc: { _status: 'published' } };
      },
      shortLink: async () => ({
        ok: true,
        shortUrl: { shortUrl: 'https://fm.no/s/abc' },
      }),
      createPostiz: async (args: { channel: string }) => {
        calls.push(`postiz:${args.channel}`);
        return { ok: true, postId: `id-${args.channel}` };
      },
    } as unknown as PublishOrchestrationDeps,
  });

  assert.equal(result.ok, true);
  assert.deepEqual(calls, ['cms', 'postiz:x', 'postiz:bluesky']);

  calls.length = 0;
  const stopped = await orchestrateHurtigsporPublish({
    content: sampleContent,
    factReceiptText: '{}',
    editorKey: 'test-key',
    postizEnabled: true,
    shouldAbort: async () => calls.includes('cms'),
    deps: {
      normalizeBlogSlug: (title: string) => title.toLowerCase().replace(/\s+/g, '-'),
      createDraft: async () => ({ ok: true, id: 'cms-2', slug: 'test-2' }),
      patchPost: async () => {
        calls.push('cms');
        return { ok: true, doc: { _status: 'published' } };
      },
      shortLink: async () => ({ ok: true, shortUrl: { shortUrl: 'https://fm.no/s/x' } }),
      createPostiz: async (args: { channel: string }) => {
        calls.push(`postiz:${args.channel}`);
        return { ok: true, postId: 'x' };
      },
    } as unknown as PublishOrchestrationDeps,
  });

  assert.equal(stopped.ok, false);
  assert.deepEqual(calls, ['cms']);
}

run()
  .then(() => {
    console.log('lib/admin/hurtigspor/publish-order.test.ts: ok');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });