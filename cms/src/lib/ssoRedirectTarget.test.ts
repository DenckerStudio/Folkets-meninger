import assert from 'node:assert/strict';
import {
  resolveCmsSsoFailureLoginUrl,
  resolveCmsSsoPostExchangeUrl,
  sanitizeCmsSsoNextPath,
} from './ssoRedirectTarget';

assert.equal(sanitizeCmsSsoNextPath(null), '/admin');
assert.equal(sanitizeCmsSsoNextPath('//evil.test'), '/admin');
assert.equal(sanitizeCmsSsoNextPath('/admin/collections/posts'), '/admin/collections/posts');

assert.equal(
  resolveCmsSsoPostExchangeUrl({
    serverUrl: 'https://cms.folkets-meninger.no',
    next: null,
  }),
  'https://cms.folkets-meninger.no/admin',
);

assert.equal(
  resolveCmsSsoPostExchangeUrl({
    serverUrl: 'https://cms.example.test/',
    next: '/admin/collections/posts/1',
  }),
  'https://cms.example.test/admin/collections/posts/1',
);

assert.equal(
  resolveCmsSsoPostExchangeUrl({
    serverUrl: 'http://0.0.0.0:3000',
    next: null,
  }),
  'http://0.0.0.0:3000/admin',
);

assert.equal(
  resolveCmsSsoFailureLoginUrl('https://cms.folkets-meninger.no'),
  'https://cms.folkets-meninger.no/admin/login',
);

console.log('cms/src/lib/ssoRedirectTarget.test.ts ok');