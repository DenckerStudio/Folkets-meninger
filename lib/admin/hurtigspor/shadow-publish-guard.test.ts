import assert from 'node:assert/strict';
import { publishingBlockedByShadowOrKill } from '@/lib/admin/hurtigspor/state-machine';

assert.equal(
  publishingBlockedByShadowOrKill({ shadowMode: true, killSwitch: false }),
  true,
  'shadow never publishes',
);

console.log('lib/admin/hurtigspor/shadow-publish-guard.test.ts: ok');