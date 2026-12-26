import assert from 'node:assert/strict';
import type { ChatHearing } from '@/lib/chat/stortinget-tools';
import { pickHearingsForWeeklyNewsletter } from '@/lib/admin/publishing-studio/weekly-newsletter/hearing-pick';

function hearing(id: string, committee: string | null): ChatHearing {
  return {
    id,
    title: `Høring ${id}`,
    subtitle: null,
    statusKind: 'open',
    statusLabel: 'Åpen',
    deadline: null,
    deadlineLabel: 'Frist 1. januar 2027',
    startDate: null,
    committee,
    skriftligInnspillUrl: null,
  };
}

const sample = [
  hearing('1', 'Finans'),
  hearing('2', 'Finans'),
  hearing('3', 'Finans'),
  hearing('4', 'Justis'),
  hearing('5', 'Justis'),
];

const picked = pickHearingsForWeeklyNewsletter(sample, 2);
assert.equal(picked.length, 4);
assert.equal(picked.filter((h) => h.committee === 'Finans').length, 2);
assert.equal(picked.filter((h) => h.committee === 'Justis').length, 2);

console.log('lib/admin/publishing-studio/weekly-newsletter/hearing-pick.test.ts: ok');