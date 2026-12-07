import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const shell = readFileSync(join(process.cwd(), 'components/admin/admin-shell.tsx'), 'utf8');

assert.match(shell, /function adminExternalAriaLabel\(/);
assert.match(shell, /aria-label=\{adminExternalAriaLabel\(item\)\}/);
assert.match(shell, /ExternalLink[^>]*aria-hidden="true"/);

console.log('admin/admin-shell-external-links.test.ts: ok');