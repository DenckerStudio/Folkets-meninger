import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const migrationPath = path.join(
  repoRoot,
  'supabase/migrations/20261207120000_drop_legacy_embedding_v1.sql',
);
const sql = readFileSync(migrationPath, 'utf8');

const fnChunks = sql.split(/(?=CREATE (?:OR REPLACE )?FUNCTION public\.)/i).filter((chunk) =>
  /LANGUAGE\s+plpgsql/i.test(chunk),
);

assert.ok(fnChunks.length >= 9, `forventet minst 9 plpgsql-funksjoner, fant ${fnChunks.length}`);

const issues: string[] = [];

for (const block of fnChunks) {
  const nameMatch = block.match(/FUNCTION public\.(\w+)/i);
  const name = nameMatch?.[1] ?? 'unknown';
  const delimMatch = block.match(/AS (\$\w*\$)/i);
  if (!delimMatch) {
    issues.push(`${name}: mangler AS $...$ delimiter`);
    continue;
  }
  const delim = delimMatch[1];
  const start = block.indexOf(delim) + delim.length;
  const end = block.indexOf(delim, start);
  const body = end > start ? block.slice(start, end) : '';

  if (!/\bBEGIN\b/i.test(body)) {
    issues.push(`${name}: plpgsql uten BEGIN`);
    continue;
  }

  if (/\bDECLARE\b/i.test(body)) {
    const declareSection = body.split(/\bBEGIN\b/i)[0] ?? '';
    if (/\b(SELECT|INSERT|UPDATE|DELETE|RETURN|PERFORM)\b/i.test(declareSection)) {
      issues.push(`${name}: statement inne i DECLARE (mangler BEGIN?)`);
    }
  }
}

assert.equal(
  issues.length,
  0,
  `drop v1 plpgsql audit:\n${issues.join('\n')}`,
);

console.log(`lib/supabase/drop-legacy-embedding-v1-plpgsql-audit.test.ts: ok (${fnChunks.length} plpgsql blocks)`);