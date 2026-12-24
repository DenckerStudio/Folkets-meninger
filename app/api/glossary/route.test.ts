import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const route = readFileSync(join(process.cwd(), 'app/api/glossary/route.ts'), 'utf8');

assert.match(route, /getActiveGlossaryTerms/);
assert.match(route, /POLITICAL_GLOSSARY_REVALIDATE_SECONDS/);
assert.match(route, /s-maxage=/);

console.log('app/api/glossary/route.test.ts: ok');