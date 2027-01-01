import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OpinionCard } from '@/components/opinions/opinion-card';
import { routes } from '@/lib/routes';
import type { OpinionListItem } from '@/lib/opinions/types';

(globalThis as typeof globalThis & { React: typeof React }).React = React;
const fixture: OpinionListItem = {
  id: 'synthetic-opinion', title: 'Syntetisk standpunkt', body: 'Nøytral syntetisk tekst',
  stance: 'for', points: [{ stance: 'for', text: 'Syntetisk argument' }],
  stortingetIssueId: 'test-sak', issueTitle: 'Eksempel på sak',
  createdAt: '2026-01-01T00:00:00Z', authorUserId: null, authorName: null,
  authorInitials: 'S', sourceLabel: 'Syntetisk kildesammendrag', systemGenerated: true,
  counts: { for: 1, blank: 0, imot: 0, total: 1 },
  replyCounts: { for: 0, blank: 0, imot: 0, total: 0 },
};
function render(opinion: OpinionListItem) {
  return renderToStaticMarkup(React.createElement(OpinionCard, { opinion }));
}
const system = render(fixture);
assert.match(system, /Systemgenerert/);
assert.match(system, /Syntetisk kildesammendrag/);
assert.match(system, /Imot 0 · Blank 0 · For 0/);
assert.match(system, /<span[^>]*>0<\/span> svar/);
assert.equal((system.match(new RegExp(`href="${routes.opinion(fixture.id)}"`, 'g')) ?? []).length, 1);
assert.match(system, /Skriv din egen mening/);
assert.match(system, /Del meningen/);
const human = render({
  ...fixture, authorUserId: 'synthetic-author', authorName: 'Syntetisk innbygger',
  systemGenerated: false, sourceLabel: null,
  counts: { for: 2, blank: 0, imot: 1, total: 3 },
  replyCounts: { for: 1, blank: 0, imot: 1, total: 2 },
});
assert.match(human, /Syntetisk innbygger/);
assert.match(human, /Imot 1 · Blank 0 · For 1/);
assert.match(human, /<span[^>]*>2<\/span> svar/);
assert.doesNotMatch(human, /Skriv din egen mening|Systemgenerert/);
const body = system.indexOf('Nøytral syntetisk tekst');
assert.ok(body > system.indexOf('</a>'), 'glossary/body no longer nested in navigation link');
assert.doesNotMatch(render({ ...fixture, replyCounts: undefined }), /Imot 0 · Blank 0 · For 0/, 'unknown reply count is not zero');
console.log('opinion-card-presentation.test.ts: ok');
