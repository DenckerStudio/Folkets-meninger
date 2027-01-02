import assert from 'node:assert/strict';
import { publishTickBlocked } from '@/lib/admin/hurtigspor/service-logic';
import { publishingBlockedByShadowOrKill } from '@/lib/admin/hurtigspor/state-machine';
import { buildDualLinkSomeText } from '@/lib/admin/hurtigspor/some-text';
import type { HurtigsporSettingsRow } from '@/lib/admin/hurtigspor/types';

const baseSettings: HurtigsporSettingsRow = {
  shadowMode: false,
  killSwitch: false,
  holdMinutes: 15,
  dailyCap: 2,
  quietStartLocal: '23:00',
  quietEndLocal: '06:30',
  pollIntervalMinutes: 5,
  sourceAllowlist: ['regjeringen_rss'],
  lastDigestNotifiedOn: null,
};

assert.equal(publishingBlockedByShadowOrKill({ shadowMode: true, killSwitch: false }), true);
assert.equal(publishingBlockedByShadowOrKill({ shadowMode: false, killSwitch: true }), true);

const quietMs = Date.parse('2026-12-30T05:00:00.000Z');
assert.equal(
  publishTickBlocked({
    settings: baseSettings,
    stopRequested: false,
    nowMs: quietMs,
    publishedTodayOslo: 0,
  }),
  'quiet_hours',
);

assert.equal(
  publishTickBlocked({
    settings: baseSettings,
    stopRequested: false,
    nowMs: Date.parse('2026-12-30T12:00:00.000Z'),
    publishedTodayOslo: 2,
  }),
  'daily_cap',
);

const some = buildDualLinkSomeText({
  title: 'Lovfestet',
  primaryUrl: 'https://www.regjeringen.no/id1/',
  blogUrl: 'https://fm.no/s/abc',
});
assert.match(some, /regjeringen\.no/);
assert.match(some, /fm\.no/);

console.log('lib/admin/hurtigspor/service-path.test.ts: ok');