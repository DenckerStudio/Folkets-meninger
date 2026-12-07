import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as typeof globalThis & { React: typeof React }).React = React;
import { PollBallotDistributionBar } from '@/components/polls/poll-ballot-distribution-bar';
import {
  POLL_BALLOT_BUTTON_ORDER,
  pollBallotVoteButtonClassName,
} from '@/lib/polls/ballot-buttons';
import { pollChoiceLabel } from '@/lib/polls/labels';

const root = process.cwd();
const totals = { ja: 0, nei: 0, blank: 0, total: 0 };

assert.deepEqual(POLL_BALLOT_BUTTON_ORDER, ['nei', 'blank', 'ja'], 'fast rekkefølge er data-uavhengig');

function renderVoteBar(compact: boolean): string {
  return renderToStaticMarkup(
    React.createElement(PollBallotDistributionBar, {
      totals,
      votingOpen: true,
      userVote: null,
      compact,
      onVote: () => {},
    }),
  );
}

function assertNeiBlankJaOrder(html: string, variant: string): void {
  const labels = POLL_BALLOT_BUTTON_ORDER.map((choice) => pollChoiceLabel(choice));
  const positions = labels.map((label) => {
    const idx = html.indexOf(`>${label}<`);
    assert.ok(idx >= 0, `${variant}: mangler knapp «${label}»`);
    return idx;
  });
  assert.ok(
    positions[0] < positions[1] && positions[1] < positions[2],
    `${variant}: forventet Nei → Blank → Ja, fikk ${labels.join(' → ')}`,
  );

  for (const choice of POLL_BALLOT_BUTTON_ORDER) {
    const classToken = pollBallotVoteButtonClassName(choice).split(' ')[0] ?? '';
    assert.ok(
      html.includes(classToken),
      `${variant}: mangler fargeklasse for ${choice} (${classToken})`,
    );
  }

  const redIdx = html.indexOf('#ba0c2f');
  const whiteIdx = html.indexOf('bg-white');
  const blueIdx = html.indexOf('#0a3d9e');
  assert.ok(
    redIdx >= 0 && whiteIdx > redIdx && blueIdx > whiteIdx,
    `${variant}: farger skal følge knapperekkefølge (rød → hvit → blå)`,
  );
}

assertNeiBlankJaOrder(renderVoteBar(false), 'PollBallot (standard)');
assertNeiBlankJaOrder(renderVoteBar(true), 'PollBallot (compact, hero)');

const pollBallotSrc = readFileSync(join(root, 'components/polls/poll-ballot.tsx'), 'utf8');
const heroBallotSrc = readFileSync(join(root, 'components/hero-open-poll-ballot.tsx'), 'utf8');
const barSrc = readFileSync(
  join(root, 'components/polls/poll-ballot-distribution-bar.tsx'),
  'utf8',
);

assert.match(barSrc, /POLL_BALLOT_CHOICES\.map/, 'stemmelinje itererer fast konstant');
assert.match(heroBallotSrc, /HERO_BALLOT_CHOICE_ORDER/, 'hero bruker fast nei/blank/ja-rekkefølge');
assert.match(heroBallotSrc, /ballotChoices=\{HERO_BALLOT_CHOICE_ORDER\}/, 'hero sender rekkefølge til PollBallot');
assert.match(pollBallotSrc, /PollBallotDistributionBar/, 'PollBallot delegerer til stemmelinjen');
assert.match(heroBallotSrc, /PollBallot[\s\S]*compact/, 'hero bruker kompakt PollBallot');

console.log('lib/polls/poll-ballot-display-order.test.ts: ok');