import assert from 'node:assert/strict';
import { buildDozzleContainerHref } from '@/lib/admin/drift/dozzle-links';

const href = buildDozzleContainerHref('fm-web', 'https://logs.example.test/');
assert.ok(href?.includes('#!/container/fm-web'));

assert.equal(buildDozzleContainerHref('../evil', 'https://logs.example.test/'), null);

console.log('lib/admin/drift/dozzle-links.test.ts: ok');