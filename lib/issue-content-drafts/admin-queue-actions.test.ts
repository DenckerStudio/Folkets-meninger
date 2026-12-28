import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  dismissIssueContentDraftFromQueue,
  setIssueContentDraftPublished,
} from '@/lib/issue-content-drafts/admin-service';

const serviceSrc = readFileSync(
  join(process.cwd(), 'lib/issue-content-drafts/admin-service.ts'),
  'utf8',
);
const routeSrc = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/issue-content-drafts/route.ts'),
  'utf8',
);
const migrationSrc = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261228121500_admin_queue_rejections.sql'),
  'utf8',
);

assert.match(serviceSrc, /review_dismissed_at/);
assert.doesNotMatch(serviceSrc, /quality_flag: false/);
assert.doesNotMatch(serviceSrc, /quality_reason: null/);
assert.match(serviceSrc, /missing_seo_description/);
assert.match(routeSrc, /missing_seo_description/);

assert.match(migrationSrc, /review_dismissed_at/);
assert.match(migrationSrc, /missing_seo_description/);

assert.equal(typeof dismissIssueContentDraftFromQueue, 'function');
assert.equal(typeof setIssueContentDraftPublished, 'function');

console.log('lib/issue-content-drafts/admin-queue-actions.test.ts: ok');