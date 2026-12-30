import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ensurePdfParseWorker, resolvedPdfWorkerPath } from '@/lib/admin/fetch/pdf-parse-worker';

assert.ok(existsSync(resolvedPdfWorkerPath()), 'pdf.worker.mjs should resolve from node_modules');

ensurePdfParseWorker();
ensurePdfParseWorker();

console.log('pdf-parse-worker.test.ts: ok');