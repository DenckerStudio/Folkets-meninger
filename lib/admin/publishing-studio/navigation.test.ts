import assert from 'node:assert/strict';
import {
  parsePublishingStudioTab,
  publiseringsstudioHref,
  publiseringsstudioWeeklyDraftHref,
} from '@/lib/admin/publishing-studio/navigation';

assert.equal(parsePublishingStudioTab(undefined), 'some');
assert.equal(parsePublishingStudioTab('ukens-nyhetsbrev'), 'ukens-nyhetsbrev');
assert.equal(parsePublishingStudioTab('ord-vs-handling'), 'ord-vs-handling');

assert.match(publiseringsstudioHref('blogg'), /fane=blogg/);
assert.equal(publiseringsstudioHref('some'), publiseringsstudioHref());

assert.match(publiseringsstudioWeeklyDraftHref('abc-123'), /fane=ukens-nyhetsbrev/);
assert.match(publiseringsstudioWeeklyDraftHref('abc-123'), /ukentlig=abc-123/);

console.log('lib/admin/publishing-studio/navigation.test.ts: ok');