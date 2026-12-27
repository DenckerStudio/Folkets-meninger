import assert from 'node:assert/strict';
import {
  isPersonvernResponseOverdue,
  personvernResponseDeadlineDayNumber,
} from '@/lib/admin/site-feedback/personvern-deadline';
import { osloCalendarDayNumber } from '@/lib/format/date';

const createdAt = '2026-01-15T10:00:00.000Z';
const deadlineDay = personvernResponseDeadlineDayNumber(createdAt);
assert.ok(deadlineDay != null);

const overdueNow = new Date((deadlineDay + 2) * 86_400_000);
assert.equal(isPersonvernResponseOverdue(createdAt, overdueNow, false), true);

const safeNow = new Date((deadlineDay - 3) * 86_400_000);
assert.equal(isPersonvernResponseOverdue(createdAt, safeNow, false), false);

const nowDay = osloCalendarDayNumber(safeNow);
assert.ok(deadlineDay - nowDay <= 7);

console.log('lib/admin/site-feedback/personvern-oversikt.test.ts: ok');