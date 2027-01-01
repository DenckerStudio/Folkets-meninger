import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PollCard } from '@/components/polls/poll-card';
import { PollResultView } from '@/components/polls/poll-result-view';
import { routes } from '@/lib/routes';
import type { PollRecord } from '@/lib/polls/types';
import { POLL_FYLKE_HIDDEN_UNTIL_VOTE_MESSAGE } from '@/lib/polls/poll-distribution-reveal';

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const poll: PollRecord = {
  id: 'fixture-public-poll', title: 'Et syntetisk avstemningsspørsmål',
  neutralSummary: 'En nøytral syntetisk beskrivelse av saken.', sourceUrls: [],
  track: 'stortinget', status: 'open', opensAt: null, closesAt: null,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  expiredAt: null, restoredAt: null, stortingetIssueId: null, citizenInitiativeId: null,
};
const full = { ja: 9, nei: 5, blank: 1, total: 15 };
const few = { ja: 1, nei: 2, blank: 1, total: 4 };

function render(status: PollRecord['status'], hasVoted: boolean, totals = full) {
  return renderToStaticMarkup(React.createElement(PollCard, { poll: { ...poll, status }, totals, hasVoted }));
}
const open = render('open', false);
assert.equal((open.match(new RegExp(`href="${routes.poll(poll.id)}"`, 'g')) ?? []).length, 1);
assert.match(open, /Et syntetisk avstemningsspørsmål/);
assert.match(open, /En nøytral syntetisk beskrivelse/);
assert.doesNotMatch(open, /role="img"|Du har stemt|Slik regner vi tallene/);

const voted = render('open', true);
assert.match(voted, /Du har stemt/);
assert.match(voted, /role="img"/);
assert.match(voted, /ikke representativt for hele befolkningen/);
assert.match(voted, /Slik regner vi tallene/);
assert.match(voted, /relative z-10/, 'methodology remains independently clickable above stretched card link');
assert.equal((voted.match(new RegExp(`href="${routes.poll(poll.id)}"`, 'g')) ?? []).length, 1);
assert.doesNotMatch(render('open', true, few), /role="img"/);

const closed = render('closed', false);
assert.match(closed, /Avsluttet/);
assert.match(closed, /role="img"/);
assert.doesNotMatch(render('closed', false, few), /role="img"/);
const expired = renderToStaticMarkup(React.createElement(PollCard, {
  poll: { ...poll, closesAt: '2020-01-01T00:00:00Z' }, totals: full,
}));
assert.match(expired, /Avsluttet/);

const hidden = renderToStaticMarkup(React.createElement(PollResultView, {
  byFylke: [], hiddenUntilVote: true,
}));
assert.ok(hidden.includes(POLL_FYLKE_HIDDEN_UNTIL_VOTE_MESSAGE));
assert.doesNotMatch(hidden, /<table/);

console.log('poll-card-presentation.test.ts: ok');
