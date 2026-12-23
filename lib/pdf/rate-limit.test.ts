import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRateLimitPolicy } from '@/lib/rate-limit';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

for (const file of [
  'app/api/pdf/sak/[id]/route.ts',
  'app/api/pdf/blogg/[slug]/route.ts',
  'app/api/pdf/horing-utkast/route.ts',
]) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  assert.match(src, /checkPdfExportRateLimit/);
}

const policy = getRateLimitPolicy('/api/pdf/sak/1', 'GET');
assert.ok(policy);
assert.equal(policy?.limit, 12);

console.log('lib/pdf/rate-limit.test.ts: ok');