import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseValgomatAdminView } from './valgomat-admin-view';

assert.equal(parseValgomatAdminView('pastander'), 'pastander');
assert.equal(parseValgomatAdminView('partistandpunkt'), 'partistandpunkt');
assert.equal(parseValgomatAdminView(null), 'partistandpunkt');
assert.equal(parseValgomatAdminView(undefined), 'partistandpunkt');
assert.equal(parseValgomatAdminView(''), 'partistandpunkt');
assert.equal(parseValgomatAdminView('ukjent'), 'partistandpunkt');

const dir = join(import.meta.dirname);
const viewSrc = readFileSync(join(dir, 'valgomat-admin-view.ts'), 'utf8');
assert.doesNotMatch(viewSrc, /['"]use client['"]/);

const pageSrc = readFileSync(join(dir, 'page.tsx'), 'utf8');
assert.match(pageSrc, /from '\.\/valgomat-admin-view'/);
assert.doesNotMatch(pageSrc, /parseValgomatAdminView[\s\S]*admin-valgomat-hub-client/);

console.log('apps/admin/app/dashboard/admin/data/valgomat-partistandpunkt/valgomat-admin-view.test.ts: ok');