import assert from 'node:assert/strict';
import { parseUpsertWakeupReportBody } from '@/lib/research/wakeup-reports/ops-schema';
import { WAKEUP_REPORT_ETIKETT } from '@/lib/research/wakeup-reports/constants';

const valid = {
  request_id: 'wakeup-abc123',
  tema: 'Strengere regler for elsparkesykler',
  standpunkt: 'Flertallet vil ha nasjonale minstekrav til hjelm og forsikring.',
  omfang: { antall_kommentarer: 320, poeng: 1500, antall_trader: 4 },
  argumenter_for: ['Tryggere trafikk for alle'],
  argumenter_mot: ['Kan bli dyrt for brukere'],
  lovhenvisning: { tekst: 'Vegtrafikkloven', usikker: true },
  finnes_horing_sak_avstemning: { finnes: false, treff: [] },
  etikett: WAKEUP_REPORT_ETIKETT,
  tema_id: '00000000-0000-4000-8000-000000000101',
};

const ok = parseUpsertWakeupReportBody(valid);
assert.equal(ok.ok, true);

const rejected = parseUpsertWakeupReportBody({
  ...valid,
  standpunkt: 'Bruker u/hackeren sa "dette er et veldig langt ordrett sitat fra en person"',
});
assert.equal(rejected.ok, false);
if (!rejected.ok && rejected.status === 422) {
  assert.ok(rejected.rejections.length > 0);
}

const reddit = parseUpsertWakeupReportBody({
  ...valid,
  argumenter_for: ['Dette er en nøytral oppsummering uten brukernavn'],
});
assert.equal(reddit.ok, true);

console.log('lib/research/wakeup-reports/ops-schema.test.ts ok');