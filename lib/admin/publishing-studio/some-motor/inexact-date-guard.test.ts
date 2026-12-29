import assert from 'node:assert/strict';
import { textUsesInexactDeadlineDates } from '@/lib/admin/publishing-studio/some-motor/inexact-date-guard';

assert.ok(textUsesInexactDeadlineDates('Høringen har frist i januar 2027.'));
assert.ok(textUsesInexactDeadlineDates('Behandlingen er satt til januar 2027 i komiteen.'));
assert.ok(textUsesInexactDeadlineDates('Saken skal behandles i mars 2026.'));
assert.equal(textUsesInexactDeadlineDates('Frist 12. januar 2027.'), null);
assert.equal(textUsesInexactDeadlineDates('Behandling 7. januar 2027.'), null);

console.log('lib/admin/publishing-studio/some-motor/inexact-date-guard.test.ts: ok');