import assert from 'node:assert/strict';
import { parsePublishedChangelogAction } from '@/lib/admin/changelog-published-action';

const edit = parsePublishedChangelogAction({
  action: 'edit',
  id: 'a',
  title: 'Tittel her',
  body: 'Tekst med tilstrekkelig lengde for testen.',
});
assert.equal('error' in edit, false);
if (!('error' in edit)) {
  assert.equal(edit.action, 'edit');
  assert.equal(edit.id, 'a');
}

const unpub = parsePublishedChangelogAction({ action: 'unpublish', id: 'b' });
assert.equal('error' in unpub, false);
if (!('error' in unpub)) {
  assert.equal(unpub.action, 'unpublish');
}

const missing = parsePublishedChangelogAction({ action: 'unpublish', id: '  ' });
assert.equal('error' in missing && missing.error, 'Mangler innlegg');

const bad = parsePublishedChangelogAction({ action: 'merge', id: 'c' });
assert.equal('error' in bad && bad.error, 'Ugyldig handling');

console.log('changelog-published-action.test.ts: ok');