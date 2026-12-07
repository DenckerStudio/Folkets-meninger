import assert from 'node:assert/strict';
import {
  PUBLIC_LISTING_VISIBILITY_CACHE_KEY,
  PUBLIC_LISTING_VISIBILITY_REVALIDATE_SECONDS,
} from '@/lib/public-pages/cached-listing-visibility';

assert.equal(PUBLIC_LISTING_VISIBILITY_CACHE_KEY, 'public-listing-visibility');
assert.equal(PUBLIC_LISTING_VISIBILITY_REVALIDATE_SECONDS, 600);

console.log('lib/public-pages/cached-listing-visibility.test.ts: ok');