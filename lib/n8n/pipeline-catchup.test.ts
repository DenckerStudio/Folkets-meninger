import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipelineCatchupUserMessage } from './pipeline-catchup-user-message';

const src = readFileSync(join(process.cwd(), 'lib/n8n/pipeline-catchup.ts'), 'utf8');

assert.doesNotMatch(src, /listPendingLegacyEmbeddingIssueIds/);
assert.doesNotMatch(src, /isLegacyEmbeddingsRetryEnabled/);
assert.doesNotMatch(src, /N8N_DOCUMENT_EMBEDDINGS_WEBHOOK_URL/);
assert.doesNotMatch(src, /triggerDocumentEmbeddingsWebhook/);
assert.match(src, /PIPELINE_EMBEDDING_CATCHUP_CONCURRENCY/);
assert.match(src, /embeddingsConfigured/);
assert.match(src, /runEmbeddingCatchupIngest/);
assert.match(src, /listPendingEmbeddingV2IssueIds/);
assert.match(src, /enqueueEmbeddingV2Ingest/);

const triggerSrc = readFileSync(
  join(process.cwd(), 'lib/trigger-embedding-v2-queue-core.ts'),
  'utf8',
);
assert.match(triggerSrc, /enqueueEmbeddingV2Ingest/);
assert.match(
  readFileSync(join(process.cwd(), 'lib/trigger-embedding-v2-queue.ts'), 'utf8'),
  /trigger-embedding-v2-queue-core/,
);

assert.match(src, /N8N_PIPELINE_HEALTH_WEBHOOK_URL/);

const routeSrc = readFileSync(
  join(process.cwd(), 'app/api/admin/pipeline-health/route.ts'),
  'utf8',
);
assert.match(routeSrc, /after\(/);
assert.match(routeSrc, /runEmbeddingCatchupIngest/);
assert.match(routeSrc, /status:\s*502/);

assert.equal(
  pipelineCatchupUserMessage({ health: true, embeddingsIssuesTriggered: 0 }),
  'Oppfrisking er startet. Køene oppdateres i bakgrunnen.',
);
assert.equal(
  pipelineCatchupUserMessage({ health: false, embeddingsIssuesTriggered: 2 }),
  'Oppfrisking er startet. Køene oppdateres i bakgrunnen.',
);
assert.equal(
  pipelineCatchupUserMessage({ health: false, embeddingsIssuesTriggered: 0 }),
  'Ingen oppfrisking ble startet. Helsesjekken for pipelinen er ikke konfigurert i dette miljøet.',
);
assert.match(
  pipelineCatchupUserMessage(undefined),
  /Ingen oppfrisking ble startet/,
);

const reelsSrc = readFileSync(
  join(process.cwd(), 'app/dashboard/admin/reels/admin-reels-client.tsx'),
  'utf8',
);
assert.match(reelsSrc, /pipeline-catchup-user-message/);
assert.doesNotMatch(reelsSrc, /from '@\/lib\/n8n\/pipeline-catchup'/);
assert.doesNotMatch(reelsSrc, /embeddingsConfigured/);

const userMessageSrc = readFileSync(
  join(process.cwd(), 'lib/n8n/pipeline-catchup-user-message.ts'),
  'utf8',
);
assert.doesNotMatch(userMessageSrc, /server-only/);
assert.doesNotMatch(userMessageSrc, /trigger-webhook/);

const ingestServerSrc = readFileSync(
  join(process.cwd(), 'lib/stortinget-document-ingest.server.ts'),
  'utf8',
);
assert.match(ingestServerSrc, /triggerEmbeddingV2Queue/);
assert.doesNotMatch(ingestServerSrc, /triggerDocumentEmbeddingsWebhook/);
assert.match(ingestServerSrc, /embedding_v2_status/);
assert.doesNotMatch(
  readFileSync(join(process.cwd(), 'lib/stortinget-document-ingest.ts'), 'utf8'),
  /triggerEmbeddingV2Queue/,
);

console.log('pipeline-catchup.test.ts: ok');