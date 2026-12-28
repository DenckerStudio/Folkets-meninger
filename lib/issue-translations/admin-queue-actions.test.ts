import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  issueTranslationHasQueueContent,
  listIssueTranslationsForAdmin,
  dismissIssueTranslationFromQueue,
} from '@/lib/issue-translations/admin-service';

const serviceSrc = readFileSync(
  join(process.cwd(), 'lib/issue-translations/admin-service.ts'),
  'utf8',
);
const migrationSrc = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261228121500_admin_queue_rejections.sql'),
  'utf8',
);

assert.match(serviceSrc, /queue_rejected_at/);
assert.match(serviceSrc, /queue_rejected_fingerprint/);
assert.match(serviceSrc, /issue_translation_content_fingerprint/);
assert.doesNotMatch(serviceSrc, /title: null,\s*summary: null/);
assert.match(serviceSrc, /\.is\('queue_rejected_at', null\)/);

assert.match(migrationSrc, /queue_rejected_at/);
assert.match(migrationSrc, /issue_translation_content_fingerprint/);

assert.equal(
  issueTranslationHasQueueContent({
    published: true,
    title: 'A',
    summary: 'B',
  }),
  false,
);
assert.equal(
  issueTranslationHasQueueContent({
    published: false,
    title: 'A',
    summary: null,
  }),
  true,
);

assert.equal(typeof listIssueTranslationsForAdmin, 'function');
assert.equal(typeof dismissIssueTranslationFromQueue, 'function');

console.log('lib/issue-translations/admin-queue-actions.test.ts: ok');