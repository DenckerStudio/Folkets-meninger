import assert from 'node:assert/strict';
import {
  BLOG_FACT_RECEIPT_MAX_CHARS,
  normalizeBlogFactReceipt,
  parseBlogFactReceiptInput,
} from '@/lib/blog/fact-receipt';

const empty = parseBlogFactReceiptInput({});
assert.equal(empty.ok, true);
if (empty.ok) assert.equal(empty.value, undefined);

for (const [input, expected] of [
  [{ fact_receipt: '  Kilder OK  ' }, 'Kilder OK'],
  [{ factReceipt: 'Alias' }, 'Alias'],
  [{ fact_receipt: { text: ' Strukturert ' } }, 'Strukturert'],
  [{ fact_receipt: '' }, undefined],
] as const) {
  const parsed = parseBlogFactReceiptInput(input);
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.equal(parsed.value, expected);
}

const bad = parseBlogFactReceiptInput({ fact_receipt: { foo: 1 } });
assert.equal(bad.ok, false);

assert.equal(normalizeBlogFactReceipt('a'.repeat(BLOG_FACT_RECEIPT_MAX_CHARS + 10)).length, BLOG_FACT_RECEIPT_MAX_CHARS);

console.log('lib/blog/fact-receipt.test.ts ok');