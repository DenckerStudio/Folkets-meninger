import assert from 'node:assert/strict';
import { filterBlogEvidenceLinks, summarizeBlogEvidence } from './blog-evidence-review';
import { parseEditorialFactReceipt } from './fact-receipt-display';

const absent = summarizeBlogEvidence(parseEditorialFactReceipt(null), []);
assert.equal(absent.receiptLabel, 'Ingen faktakvittering vedlagt');
assert.equal(absent.draftLinkCount, 0);
assert.equal(absent.receiptLinkCount, 0);
assert.match(absent.flags.join(' '), /Ingen gyldige nettlenker/);

const sourceWithoutReceipt = summarizeBlogEvidence(parseEditorialFactReceipt(null), [
  { label: 'A', url: 'https://example.invalid/a' },
  { label: 'Duplikat', url: 'https://example.invalid/a' },
  { label: 'Ugyldig', url: 'javascript:alert(1)' },
]);
assert.equal(sourceWithoutReceipt.draftLinkCount, 1);
assert.equal(sourceWithoutReceipt.receiptLinkCount, 0);
assert.match(sourceWithoutReceipt.receiptLabel, /Ingen faktakvittering/);
assert.doesNotMatch(sourceWithoutReceipt.flags.join(' '), /Ingen gyldige nettlenker/);
assert.match(sourceWithoutReceipt.flags.join(' '), /1 vedlagt lenke vises ikke/);
const filtered = filterBlogEvidenceLinks(parseEditorialFactReceipt(JSON.stringify({
  sources: [{ url: 'https://user:pass@example.invalid/secret' }, { url: 'https://example.invalid/a' }],
})), [{ label: 'Ugyldig', url: 'javascript:alert(1)' }, { label: 'A', url: 'https://example.invalid/a' }]);
assert.equal(filtered.sourceLinks.length, 1);
assert.equal(filtered.parsed.kind, 'structured');
if (filtered.parsed.kind === 'structured') assert.equal(filtered.parsed.sources.length, 1);

const plain = summarizeBlogEvidence(parseEditorialFactReceipt('Se https://example.invalid/notat'), []);
assert.equal(plain.receiptLabel, 'Ustrukturert grunnlagsnotat');
assert.equal(plain.receiptLinkCount, 1);
assert.equal(plain.flags.length, 1);

const unrecognized = summarizeBlogEvidence(parseEditorialFactReceipt('{"unknown": 1}'), []);
assert.equal(unrecognized.receiptLabel, 'Ingen lesbare kontrollopplysninger');
assert.ok(unrecognized.flags.length > 0);

const complete = summarizeBlogEvidence(parseEditorialFactReceipt(JSON.stringify({
  sources: [{ url: 'https://example.invalid/notat' }, { url: 'https://example.invalid/notat' }],
  verified_numbers: [{ label: 'Beløp', value: '10 kr', source: 'Dokument 1' }],
  verified_dates: [{ label: 'Dato', value: '2026-12-20', source: 'Dokument 1' }],
  attribution_checks: [{ actor: 'Aktør A', ok: true }],
  counterpart: { status: 'present' },
})), [{ label: 'Samme lenke', url: 'https://example.invalid/notat' }]);
assert.equal(complete.receiptLabel, 'Strukturert grunnlagsnotat');
assert.equal(complete.draftLinkCount, 1);
assert.equal(complete.receiptLinkCount, 1);
assert.equal(complete.recordedClaims, 2);
assert.deepEqual(complete.flags, []);

const issues = summarizeBlogEvidence(parseEditorialFactReceipt(JSON.stringify({
  sources: [{ url: 'https://example.invalid/notat' }],
  verified_numbers: [{ label: 'Beløp', value: '10 kr' }],
  verified_dates: [{ label: 'Dato', value: '2026-12-20' }],
  attribution_checks: [{ actor: 'Aktør A', ok: false, note: 'Ulikt i to kilder' }],
  counterpart: { status: 'missing', note: 'Ingen motpart i dokumentet' },
  warnings: ['Kilder med avvikende beløp'],
})), []);
assert.match(issues.flags.join(' '), /Kilder med avvikende beløp/);
assert.match(issues.flags.join(' '), /Motpart mangler/);
assert.match(issues.flags.join(' '), /Aktør A — Ulikt i to kilder/);
assert.match(issues.flags.join(' '), /2 registrerte tall eller datoer mangler kildehenvisning/);

const unchecked = summarizeBlogEvidence(parseEditorialFactReceipt(JSON.stringify({
  counterpart: { status: 'unchecked' },
})), []);
assert.match(unchecked.flags.join(' '), /Motpart er ikke avklart/);
console.log('lib/admin/redaksjonspult/blog-evidence-review.test.ts: ok');
