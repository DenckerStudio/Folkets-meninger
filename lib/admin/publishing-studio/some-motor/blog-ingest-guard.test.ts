import assert from 'node:assert/strict';
import { rejectInternalOrLowQualityBlogSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-ingest-body-validation';

assert.match(
  rejectInternalOrLowQualityBlogSomeBody('Innsikt fra trafikk på sak X.') ?? '',
  /intern metatekst/i,
);
assert.match(
  rejectInternalOrLowQualityBlogSomeBody(
    'Teksten stopper uten punktum selv om den er lang nok til å være et innlegg',
  ) ?? '',
  /punktum/i,
);
assert.equal(
  rejectInternalOrLowQualityBlogSomeBody('Justiskomiteen åpner høring om politibudsjett.'),
  null,
);

console.log('lib/admin/publishing-studio/some-motor/blog-ingest-guard.test.ts: ok');