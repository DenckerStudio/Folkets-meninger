import assert from 'node:assert/strict';
import {
  formatPayloadValidationMessage,
  parsePayloadCreatePostResponse,
  resolvePayloadCreateFailureStatus,
} from '@/lib/cms/payload-create';

const wrapped = parsePayloadCreatePostResponse({
  doc: { id: 5, slug: 'test-slug', _status: 'draft' },
  message: 'ok',
});
assert.ok(wrapped);
assert.equal(wrapped?.id, '5');
assert.equal(wrapped?.slug, 'test-slug');
assert.equal(wrapped?._status, 'draft');

const flat = parsePayloadCreatePostResponse({ id: '7', slug: 'flat' });
assert.ok(flat);
assert.equal(flat?.id, '7');

assert.equal(parsePayloadCreatePostResponse({ doc: { slug: 'x' } }), null);

const validation = formatPayloadValidationMessage({
  errors: [{ path: 'title', message: 'Verdien er for lang' }],
});
assert.equal(validation, 'title: Verdien er for lang');

const messageOnly = formatPayloadValidationMessage({ message: 'Validation failed' });
assert.equal(messageOnly, 'Validation failed');

assert.equal(resolvePayloadCreateFailureStatus(400, true), 400);
assert.equal(resolvePayloadCreateFailureStatus(500, true), 422);
assert.equal(resolvePayloadCreateFailureStatus(409, false), 409);
assert.equal(resolvePayloadCreateFailureStatus(503, false), 502);

const invalidField = formatPayloadValidationMessage({
  errors: [{ path: 'id', message: 'The following field is invalid' }],
});
assert.equal(invalidField, 'id: The following field is invalid');

console.log('lib/cms/payload-create.test.ts ok');
