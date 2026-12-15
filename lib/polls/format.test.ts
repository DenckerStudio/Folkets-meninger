import {
  emptyPollTotals,
  formatPollBallotPercentDisplay,
  pollChoicePercent,
  isPollVotingOpen,
} from '@/lib/polls/format';
import { POLL_BALLOT_CHOICES, pollChoiceLabel, pollTrackLabel } from '@/lib/polls/labels';
import { isNorwayCountyCode } from '@/lib/polls/norway-counties';
import type { PollTotals } from '@/lib/polls/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(emptyPollTotals().total === 0, 'empty totals');
assert(
  pollChoicePercent({ ja: 5, nei: 5, blank: 0, total: 10 }, 'ja') === 50,
  'percent',
);
assert(pollChoicePercent({ ja: 2, nei: 2, blank: 0, total: 4 }, 'ja') === null, 'below min');
assert(
  isPollVotingOpen({
    status: 'open',
    opensAt: null,
    closesAt: new Date(Date.now() + 60_000).toISOString(),
  }),
  'open poll',
);
assert(
  !isPollVotingOpen({
    status: 'closed',
    opensAt: null,
    closesAt: null,
  }),
  'closed poll',
);

const sample: PollTotals = { ja: 5, nei: 0, blank: 0, total: 5 };
assert(pollChoicePercent(sample, 'nei') === 0, 'zero side');
assert(pollChoiceLabel('ja') === 'Ja', 'ja label');
assert(pollChoiceLabel('blank') === 'Blank', 'blank label');
assert(
  POLL_BALLOT_CHOICES.length === 3 &&
    POLL_BALLOT_CHOICES[0] === 'nei' &&
    POLL_BALLOT_CHOICES[1] === 'blank' &&
    POLL_BALLOT_CHOICES[2] === 'ja',
  'public poll ballot button order is nei/blank/ja',
);
assert(pollTrackLabel('citizen') === 'Brukerforslag', 'citizen track');
assert(pollTrackLabel('system') === 'Avstemning', 'system track');
assert(pollTrackLabel('stortinget') === 'Stortinget', 'stortinget track');
assert(isNorwayCountyCode('03'), 'oslo code');
assert(!isNorwayCountyCode('99'), 'invalid code');
assert(formatPollBallotPercentDisplay(12) === '12 %', 'percent display');

console.log('polls format tests OK');
