import assert from 'node:assert/strict';
import { resolveArgumentSourceHref } from '@/lib/research/argument-maps/source-href';

const opinionId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
assert.equal(
  resolveArgumentSourceHref('innlegg', opinionId),
  `/dashboard/folkets-meninger/${opinionId}`,
);

assert.equal(resolveArgumentSourceHref('ekstern', 'https://example.com/a'), 'https://example.com/a');
assert.equal(resolveArgumentSourceHref('merknad', '12345'), '/dashboard/sak/12345');

console.log('lib/research/argument-maps/source-href.test.ts ok');