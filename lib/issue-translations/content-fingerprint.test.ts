import assert from 'node:assert/strict';
import {
  issueTranslationContentFingerprint,
  translationRejectionStillApplies,
} from '@/lib/issue-translations/content-fingerprint';

const fp = issueTranslationContentFingerprint('Tittel', 'Sammendrag');
assert.equal(fp, issueTranslationContentFingerprint('Tittel', 'Sammendrag'));
assert.notEqual(fp, issueTranslationContentFingerprint('Tittel', 'Annet'));

assert.equal(translationRejectionStillApplies(fp, 'Tittel', 'Sammendrag'), true);
assert.equal(translationRejectionStillApplies(fp, 'Tittel', 'Ny tekst'), false);
assert.equal(translationRejectionStillApplies(null, 'Tittel', 'Sammendrag'), false);

console.log('lib/issue-translations/content-fingerprint.test.ts: ok');