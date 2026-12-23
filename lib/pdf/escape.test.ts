import assert from 'node:assert/strict';
import { escapeHtml } from '@/lib/pdf/escape';

assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
assert.equal(escapeHtml('Ola & Kari'), 'Ola &amp; Kari');

console.log('lib/pdf/escape.test.ts: ok');