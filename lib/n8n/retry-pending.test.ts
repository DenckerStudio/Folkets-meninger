import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'lib/n8n/retry-pending.ts'), 'utf8');

assert.match(src, /AI_SUMMARY_PENDING_SCAN_LIMIT = 200/);
assert.match(src, /\.order\('ai_summary_requested_at', \{ ascending: true, nullsFirst: true \}\)/);
assert.match(src, /\.order\('last_synced_at', \{ ascending: true \}\)/);
assert.match(src, /\.in\('stortinget_issue_id', candidateIds\)/);
assert.match(src, /isWebhookRetryEligible/);
assert.match(src, /isAiSummaryGenerationQueueEligible/);
assert.match(src, /isAiSummaryRegenerationQueueEligible/);
assert.match(src, /recordAiSummaryGenerationAttempt/);
assert.match(src, /ai_summary_generation_attempts, ai_summary_last_attempt_at/);
assert.match(src, /regeneration_attempts, regeneration_last_attempt_at/);
assert.match(src, /\.lt\('ai_summary_generation_attempts', 5\)/);
assert.match(src, /\.lt\('regeneration_attempts', 5\)/);
assert.match(src, /claimAiSummaryWebhook\(issue\.id\)/);
assert.match(src, /runRegenerationWebhookRetry/);
assert.match(src, /regeneration_requested_at/);
assert.match(
  src,
  /export async function runRegenerationWebhookRetry[\s\S]*?if \(!\(await claimFn\(issueId\)\)\)[\s\S]*?await recordFn\(issueId\)[\s\S]*?await deleteFn\(issueId\)/,
);
assert.doesNotMatch(src, /n8n_upsert_issue_ai_summary/);
assert.doesNotMatch(src, /\.from\('issue_ai_summaries'\)\.select\('stortinget_issue_id'\)\s*;/);
assert.doesNotMatch(src, /triggerDocumentEmbeddingsWebhook/);
assert.doesNotMatch(src, /listPendingLegacyEmbeddingIssueIds/);
assert.doesNotMatch(src, /isLegacyEmbeddingsRetryEnabled/);
assert.match(src, /listPendingEmbeddingV2IssueIds/);
assert.match(src, /triggerEmbeddingV2Queue/);
assert.match(src, /isEmbeddingV2IngestConfigured/);

console.log('retry-pending.test.ts: ok');
