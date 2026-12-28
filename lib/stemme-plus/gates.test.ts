import assert from 'node:assert/strict';
import {
  canUseAiChatbot,
  canUseRealtimeAlerts,
  clampNotificationFrequencyForTier,
  digestItemLimit,
  hasFullNotificationEntitlements,
} from './gates';

const prevPaused = process.env.FM_STEMME_PLUS_PAUSED;
process.env.FM_STEMME_PLUS_PAUSED = '0';

const plus = {
  subscription_tier: 'stemme_plus',
  subscription_status: 'active',
  subscription_period_end: '2099-01-01T00:00:00.000Z',
};

const free = { subscription_tier: 'free' };

assert.equal(canUseRealtimeAlerts(plus), true);
assert.equal(canUseRealtimeAlerts(free), false);
assert.equal(canUseAiChatbot(plus), true);
assert.equal(canUseAiChatbot(free), false);
assert.equal(digestItemLimit(plus), 50);
assert.equal(digestItemLimit(free), 5);
assert.equal(clampNotificationFrequencyForTier('realtime', free), 'daily');
assert.equal(clampNotificationFrequencyForTier('realtime', plus), 'realtime');

process.env.FM_STEMME_PLUS_PAUSED = '1';
assert.equal(hasFullNotificationEntitlements(free), true);
assert.equal(canUseRealtimeAlerts(free), true);
process.env.FM_STEMME_PLUS_PAUSED = '0';
assert.equal(hasFullNotificationEntitlements(free), false);

if (prevPaused === undefined) {
  delete process.env.FM_STEMME_PLUS_PAUSED;
} else {
  process.env.FM_STEMME_PLUS_PAUSED = prevPaused;
}

console.log('stemme-plus/gates.test.ts: ok');
