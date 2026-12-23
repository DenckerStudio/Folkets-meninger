import assert from 'node:assert/strict';
import { pdfCacheObjectPath, pdfContentHash } from '@/lib/pdf/cache-key';
import { PDF_TEMPLATE_VERSION } from '@/lib/pdf/config';

const hash = pdfContentHash(['sak', '200329', 'fingerprint']);
assert.equal(hash.length, 64);
assert.notEqual(hash, pdfContentHash(['sak', '200329', 'other']));

const path = pdfCacheObjectPath('sak', '200329', hash);
assert.match(path, /^sak\/200329-[a-f0-9]{16}\.pdf$/);

void PDF_TEMPLATE_VERSION;

console.log('lib/pdf/cache-key.test.ts: ok');