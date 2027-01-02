#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pdfEntry = require.resolve('pdf-parse');
const workerSrc = join(dirname(pdfEntry), '..', '..', 'worker', 'pdf.worker.mjs');
const standaloneRoot = join(repoRoot, 'apps/admin/.next/standalone');

if (!existsSync(workerSrc)) {
  console.error('copy-pdf-worker-standalone.mjs: worker source missing', workerSrc);
  process.exit(1);
}
if (!existsSync(standaloneRoot)) {
  console.log('copy-pdf-worker-standalone.mjs: skip (no standalone build yet)');
  process.exit(0);
}

const workerDest = join(
  standaloneRoot,
  'node_modules/pdf-parse/dist/worker/pdf.worker.mjs',
);
mkdirSync(dirname(workerDest), { recursive: true });
cpSync(workerSrc, workerDest);
console.log('copy-pdf-worker-standalone.mjs: copied worker to standalone');