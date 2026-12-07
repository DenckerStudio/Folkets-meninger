import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();

const SCAN_ROOTS = ['lib', 'app', 'scripts', 'workflows/n8n', 'evals'];
const SKIP_DIR = new Set(['node_modules', '.next', 'dist', 'archive', 'legacy-document-embeddings']);
const SKIP_FILES = new Set([
  'backfill-embedding-v2.ts',
  'legacy-embedding-v1-guard.test.ts',
  'embedding-v2-read-paths.test.ts',
  'workflow-source.test.ts',
  'rag.session.test.ts',
  'pipeline-catchup.test.ts',
  'system-poll-embedding-gates.test.ts',
  'docling-upsert.pglite.test.ts',
]);

const FORBIDDEN = [
  { label: 'n8n_list_pending_document_chunks', pattern: /\bn8n_list_pending_document_chunks\b/ },
  { label: 'n8n_save_document_embedding', pattern: /\bn8n_save_document_embedding\b/ },
  {
    label: 'n8n_match_issue_document_chunks (v1 wrapper)',
    pattern: /\bn8n_match_issue_document_chunks(?!_v2)\b/,
  },
  {
    label: 'match_issue_document_chunks (v1 RPC)',
    pattern: /\bmatch_issue_document_chunks(?!_v2)\b/,
  },
  { label: 'embedding_status column', pattern: /\bembedding_status\b/ },
  {
    label: 'document_chunks.embedding (not embedding_v2)',
    pattern: /document_chunks\.embedding(?!_v2)/,
  },
  { label: 'N8N_DOCUMENT_EMBEDDINGS_WEBHOOK_URL', pattern: /N8N_DOCUMENT_EMBEDDINGS_WEBHOOK_URL/ },
];

function walk(dir: string, acc: string[]) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, acc);
      continue;
    }
    if (!/\.(ts|tsx|mjs|js|md)$/.test(name)) continue;
    if (SKIP_FILES.has(name)) continue;
    acc.push(full);
  }
}

const files: string[] = [];
for (const rel of SCAN_ROOTS) {
  const dir = join(root, rel);
  try {
    walk(dir, files);
  } catch {
    // optional tree
  }
}

const violations: string[] = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const rule of FORBIDDEN) {
    if (rule.pattern.test(text)) {
      violations.push(`${file}: ${rule.label}`);
    }
  }
}

assert.equal(
  violations.length,
  0,
  `Legacy v1 embedding references:\n${violations.join('\n')}`,
);

console.log('legacy-embedding-v1-guard.test.ts: ok');