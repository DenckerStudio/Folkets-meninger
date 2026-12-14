import assert from 'node:assert/strict';
import { stripFixedSummaryOpening } from '@/lib/format/summary-opening';

assert.equal(
  stripFixedSummaryOpening('Dette gjelder i dag: Skatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('Dagens regler: skatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('dette gjelder i dag – Skatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('Dette gjelder i dag — Skatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('Dette gjelder i dag - Skatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('Dagens regler\n\nSkatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('## Dagens regler\n\nSkatten er 22 %.'),
  'Skatten er 22 %.',
);

assert.equal(
  stripFixedSummaryOpening('Dagens regler for skatt er strenge.'),
  'Dagens regler for skatt er strenge.',
);

assert.equal(
  stripFixedSummaryOpening('Partiene mener noe. Dette gjelder i dag: x'),
  'Partiene mener noe. Dette gjelder i dag: x',
);

assert.equal(stripFixedSummaryOpening(null), '');
assert.equal(stripFixedSummaryOpening(undefined), '');
assert.equal(stripFixedSummaryOpening('   '), '');

const once = stripFixedSummaryOpening('dette gjelder i dag: skatten er lav.');
const twice = stripFixedSummaryOpening(once);
assert.equal(once, twice);
assert.equal(once, 'Skatten er lav.');

console.log('lib/format/summary-opening.test.ts ok');