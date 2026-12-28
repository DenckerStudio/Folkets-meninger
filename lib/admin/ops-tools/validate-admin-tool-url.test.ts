import assert from 'node:assert/strict';
import {
  validateAdminToolUrl,
  validatePublicAdminBrowserUrl,
} from '@/lib/admin/ops-tools/validate-admin-tool-url';

assert.equal(validateAdminToolUrl(null), null);
assert.equal(validateAdminToolUrl(''), null);
assert.equal(validateAdminToolUrl('   '), null);

assert.equal(validateAdminToolUrl('https://example.test/admin'), 'https://example.test/admin');
assert.equal(validateAdminToolUrl('http://localhost:3000/tools'), 'http://localhost:3000/tools');

assert.equal(validateAdminToolUrl('javascript:alert(1)'), null);
assert.equal(validateAdminToolUrl('data:text/html,hello'), null);
assert.equal(validateAdminToolUrl('vbscript:msgbox'), null);
assert.equal(validateAdminToolUrl('not-a-url'), null);
assert.equal(validateAdminToolUrl('ftp://files.example.test'), null);

assert.equal(
  validatePublicAdminBrowserUrl('https://ops.example.test/tools'),
  'https://ops.example.test/tools',
);
assert.equal(validatePublicAdminBrowserUrl('http://192.168.1.5:3000'), null);
assert.equal(validatePublicAdminBrowserUrl('http://localhost:8080'), null);

console.log('lib/admin/ops-tools/validate-admin-tool-url.test.ts: ok');