import assert from 'node:assert/strict';
import {
  filterDueScheduledBlogDrafts,
  type PublishScheduledBlogDraftsResult,
} from '@/lib/blog/publish-scheduled-drafts';
import type { PayloadPost } from '@/lib/cms/types';

const nowMs = Date.parse('2026-06-18T12:00:00.000Z');

const due: PayloadPost = {
  id: '1',
  slug: 'a',
  title: 'A',
  excerpt: 'x',
  _status: 'draft',
  review: { state: 'godkjent' },
  publishedAt: '2026-06-18T08:00:00.000Z',
} as PayloadPost;

const future: PayloadPost = {
  ...due,
  id: '2',
  publishedAt: '2026-06-19T08:00:00.000Z',
} as PayloadPost;

const wrongState: PayloadPost = {
  ...due,
  id: '3',
  review: { state: 'til_vurdering' },
} as PayloadPost;

const filtered = filterDueScheduledBlogDrafts([due, future, wrongState], nowMs);
assert.deepEqual(filtered.map((row) => String(row.id)), ['1']);

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/ops/blog/publish-scheduled/route.ts'),
  'utf8',
);
assert.match(routeSrc, /publishScheduledBlogDrafts/);
assert.match(routeSrc, /verifyOpsSecret/);

void ({} as PublishScheduledBlogDraftsResult);

console.log('lib/blog/publish-scheduled-drafts.test.ts: ok');