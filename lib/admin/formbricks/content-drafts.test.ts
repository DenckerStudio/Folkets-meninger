import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'lib/admin/formbricks/content-drafts.ts'), 'utf8');
assert.match(src, /input\.theme\.summary/);
assert.doesNotMatch(src, /Eksempler \(anonymisert\)/);
assert.doesNotMatch(src, /exampleQuotes/);

console.log('lib/admin/formbricks/content-drafts.test.ts: ok');