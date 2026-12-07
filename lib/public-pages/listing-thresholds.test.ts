import assert from 'node:assert/strict';
import {
  meetsFolketsMeningerListingThreshold,
  meetsInnsiktListingThreshold,
  MIN_PUBLISHED_OPINIONS_FOR_PUBLIC_FOLKETS_MENINGER_LISTING,
  MIN_PUBLIC_INNSIKT_ISSUES_FOR_PUBLIC_LISTING,
} from '@/lib/public-pages/listing-thresholds';

assert.equal(MIN_PUBLISHED_OPINIONS_FOR_PUBLIC_FOLKETS_MENINGER_LISTING, 1);
assert.equal(MIN_PUBLIC_INNSIKT_ISSUES_FOR_PUBLIC_LISTING, 1);

assert.equal(meetsFolketsMeningerListingThreshold(0), false);
assert.equal(meetsFolketsMeningerListingThreshold(1), true);
assert.equal(meetsFolketsMeningerListingThreshold(12), true);

assert.equal(meetsInnsiktListingThreshold(0), false);
assert.equal(meetsInnsiktListingThreshold(1), true);

console.log('lib/public-pages/listing-thresholds.test.ts: ok');