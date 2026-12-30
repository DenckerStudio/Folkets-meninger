#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const standaloneRoot = join(repoRoot, 'apps/admin/.next/standalone');
const require = createRequire(import.meta.url);

function findWorkerUnderStandalone() {
  const candidates = [
    join(standaloneRoot, 'node_modules/pdf-parse/dist/worker/pdf.worker.mjs'),
    join(standaloneRoot, 'apps/admin/node_modules/pdf-parse/dist/worker/pdf.worker.mjs'),
  ];
  for (const path of candidates) {
    if (existsSync(path)) return path;
  }
  return null;
}

const pdfEntry = require.resolve('pdf-parse');
const sourceWorker = join(dirname(pdfEntry), '..', '..', 'worker', 'pdf.worker.mjs');
if (!existsSync(sourceWorker)) {
  console.error('pdf.worker.mjs missing in node_modules:', sourceWorker);
  process.exit(1);
}

const standaloneWorker = findWorkerUnderStandalone();
if (!standaloneWorker) {
  console.error(
    'After apps/admin build, pdf.worker.mjs was not traced into .next/standalone. Check outputFileTracingIncludes.',
  );
  process.exit(1);
}

const { PDFParse } = require('pdf-parse');
PDFParse.setWorker(pathToFileURL(standaloneWorker).href);

console.log('verify-admin-pdf-worker.mjs: ok', standaloneWorker);