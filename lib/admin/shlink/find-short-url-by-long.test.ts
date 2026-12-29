import assert from 'node:assert/strict';
import {
  findShlinkShortUrlByLongUrl,
  normalizeLongUrlForShlinkMatch,
} from '@/lib/admin/shlink/find-short-url-by-long';

assert.equal(
  normalizeLongUrlForShlinkMatch('https://example.no/path/'),
  normalizeLongUrlForShlinkMatch('https://example.no/path'),
);

const row = findShlinkShortUrlByLongUrl(
  [
    {
      shortCode: 'x',
      shortUrl: 'https://l.test/x',
      longUrl: 'https://www.folkets-meninger.no/blogg/eksempel',
      dateCreated: null,
      tags: [],
      visitCount: 3,
    },
  ],
  'https://www.folkets-meninger.no/blogg/eksempel/',
);
assert.equal(row?.shortCode, 'x');

console.log('lib/admin/shlink/find-short-url-by-long.test.ts: ok');