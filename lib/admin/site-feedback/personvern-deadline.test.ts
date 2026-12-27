import assert from 'node:assert/strict';
import { siteFeedbackCategoryLabel } from '@/lib/admin/site-feedback/constants';
import {
  isPersonvernDeadlineApproaching,
  isPersonvernResponseOverdue,
  personvernDaysUntilDeadline,
  personvernResponseDeadlineLabel,
} from '@/lib/admin/site-feedback/personvern-deadline';

assert.equal(
  siteFeedbackCategoryLabel('personvern'),
  'Personvern / innsyn og sletting',
);

assert.equal(
  personvernResponseDeadlineLabel('2026-12-04T13:05:00.000Z'),
  '4. januar 2027',
);

assert.equal(
  isPersonvernResponseOverdue('2026-10-01T12:00:00.000Z', new Date('2026-12-14T12:00:00.000Z'), false),
  true,
);

assert.equal(
  isPersonvernResponseOverdue('2026-12-10T12:00:00.000Z', new Date('2026-12-14T12:00:00.000Z'), false),
  false,
);

assert.equal(
  isPersonvernResponseOverdue('2026-10-01T12:00:00.000Z', new Date('2026-12-14T12:00:00.000Z'), true),
  false,
);

assert.equal(
  isPersonvernDeadlineApproaching(
    '2026-11-28T10:00:00.000Z',
    new Date('2026-12-27T12:00:00.000Z'),
    false,
  ),
  true,
);

assert.ok(
  personvernDaysUntilDeadline('2026-11-28T10:00:00.000Z', new Date('2026-12-27T12:00:00.000Z'))! <= 7,
);

console.log('lib/admin/site-feedback/personvern-deadline.test.ts: ok');