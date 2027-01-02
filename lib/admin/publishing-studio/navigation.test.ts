import assert from 'node:assert/strict';
import {
  parsePublishingStudioTab,
  publiseringsstudioHref,
  publiseringsstudioWeeklyDraftHref,
  publiseringsstudioApprovalHref,
  PUBLISHING_STUDIO_TABS,
  PUBLISHING_STUDIO_TAB_LABELS,
} from '@/lib/admin/publishing-studio/navigation';

assert.equal(parsePublishingStudioTab(undefined), 'some');
assert.equal(parsePublishingStudioTab('godkjenning'), 'godkjenning');
assert.equal(parsePublishingStudioTab(['godkjenning','some']), 'godkjenning');
assert.equal(PUBLISHING_STUDIO_TABS[0], 'godkjenning');
assert.equal(PUBLISHING_STUDIO_TAB_LABELS.godkjenning, 'Godkjenning');
assert.equal(publiseringsstudioApprovalHref(), publiseringsstudioHref('godkjenning'));

const deepLink = new URL(publiseringsstudioApprovalHref({
  type: ['vurdering', 'publisering'], item: 'sammendrag:900001', pollId: 'poll+1',
  id: 'legacy', view: 'archive', fane: 'some', next: '//example.invalid',
}), 'https://example.invalid');
assert.equal(deepLink.pathname, '/dashboard/admin/innhold/publiseringsstudio');
assert.deepEqual([...deepLink.searchParams.entries()], [
  ['fane','godkjenning'], ['type','vurdering'], ['item','sammendrag:900001'],
  ['pollId','poll+1'], ['id','legacy'], ['view','archive'],
]);
assert.equal(parsePublishingStudioTab('ukens-nyhetsbrev'), 'ukens-nyhetsbrev');
assert.equal(parsePublishingStudioTab('ord-vs-handling'), 'ord-vs-handling');

assert.match(publiseringsstudioHref('blogg'), /fane=blogg/);
assert.equal(publiseringsstudioHref('some'), publiseringsstudioHref());

assert.match(publiseringsstudioWeeklyDraftHref('abc-123'), /fane=ukens-nyhetsbrev/);
assert.match(publiseringsstudioWeeklyDraftHref('abc-123'), /ukentlig=abc-123/);

console.log('lib/admin/publishing-studio/navigation.test.ts: ok');