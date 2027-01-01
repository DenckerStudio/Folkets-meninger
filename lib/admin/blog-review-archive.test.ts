import assert from 'node:assert/strict';
import { listExpiredBlogDraftsForQueue, restoreExpiredBlogDraft } from './blog-review';
import type { PayloadPost, PayloadListResponse } from '@/lib/cms/types';
import type { payloadFetchList } from '@/lib/cms/payload-client';

const date = '2026-12-27T00:00:00.000Z';
const now = '2027-01-01T00:00:00.000Z';
const fixture = (id: string): PayloadPost => ({
  id, title: 'Syntetisk utkast', slug: 'syntetisk-utkast', excerpt: 'Ingress', bodyMarkdown: 'Tekst',
  _status: 'draft', expiredAt: date, updatedAt: date, review: { state: 'ny', note: 'Bevares' },
});

async function run() {
  const rows = Array.from({length: 130}, (_, i) => fixture(String(i+1)));
  const pages: number[] = [];
  const fetchList: typeof payloadFetchList = async <T>(collection: string, query: Record<string, string | number | boolean | undefined>) => {
    assert.equal(collection, 'posts');
    assert.equal(query.sort, 'id');
    assert.equal(query['where[expiredAt][exists]'], 'true');
    const page = Number(query.page);
    pages.push(page);
    return { docs: rows.slice((page-1)*50,page*50) as T[], page, totalDocs:130, totalPages:3, hasNextPage:page<3 } as PayloadListResponse<T>;
  };
  const all = await listExpiredBlogDraftsForQueue({ includeAvvist: true, fetchList });
  assert.equal(all.length, 130);
  assert.deepEqual(pages, [1,2,3]);
  const incomplete = (() => Promise.resolve({docs: [], page: 1,totalPages: 3,totalDocs:130,hasNextPage:true})) as unknown as typeof payloadFetchList;
  await assert.rejects(() => listExpiredBlogDraftsForQueue({fetchList:incomplete}), /ufullstendig/);

  let post = fixture('42');
  let patches = 0;
  const deps = {
    editorKey: 'synthetic-editor',
    now: () => now,
    getPost: async () => ({ ok: true as const, doc: post }),
    patchPost: async (id: string, body: Record<string, unknown>, key?: string | null, options?: {draft?: boolean}) => {
      patches++;
      assert.equal(id, '42'); assert.equal(key, 'synthetic-editor'); assert.equal(options?.draft, true);
      assert.deepEqual(body, { _status:'draft', expiredAt:null, restoredAt:now, review:{state:'til_vurdering',note:'Bevares'} });
      return { ok: true as const, id, doc: {...post, _status:'draft' as const, expiredAt:null, restoredAt:now, review:{state:'til_vurdering'}} };
    },
  };
  assert.deepEqual(await restoreExpiredBlogDraft('42',date,deps), {ok:true});
  assert.equal(patches,1);
  for (const bad of [{...fixture('42'),_status:'published' as const}, {...fixture('42'),review:{state:'avvist'}}, {...fixture('42'),expiredAt:null}]) {
    post = bad;
    assert.equal((await restoreExpiredBlogDraft('42',date,deps)).ok,false);
  }
  post = fixture('42');
  assert.equal((await restoreExpiredBlogDraft('42',now,deps)).ok,false);
  assert.equal((await restoreExpiredBlogDraft('42',date,{...deps,editorKey:null})).ok,false);
  assert.equal(patches,1);
  console.log('blog-review-archive.test.ts ok');
}
void run();
