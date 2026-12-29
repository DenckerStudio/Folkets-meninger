import assert from 'node:assert/strict';
import { textUsesInexactDeadlineDates } from '@/lib/admin/publishing-studio/some-motor/inexact-date-guard';

assert.ok(textUsesInexactDeadlineDates('Høringen har frist i januar 2027.'));
assert.equal(textUsesInexactDeadlineDates('Frist 12. januar 2027.'), null);

console.log('lib/admin/publishing-studio/some-motor/inexact-date-guard.test.ts: ok');