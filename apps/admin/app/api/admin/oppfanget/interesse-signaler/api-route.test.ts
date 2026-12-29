import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const route = readFileSync(join(import.meta.dirname, 'route.ts'), 'utf8');

assert.match(route, /requireAdmin\(\)/);
assert.match(route, /loadInteresseSignalerForAdmin/);
assert.doesNotMatch(route, /N8N_API_KEY/);

console.log('apps/admin/app/api/admin/oppfanget/interesse-signaler/api-route.test.ts: ok');