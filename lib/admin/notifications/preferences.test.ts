import assert from 'node:assert/strict';
import {
  buildDisabledByUser,
  isTypeEnabledForUser,
  mergePreferencesForUser,
  shouldDeliverNotificationType,
} from '@/lib/admin/notifications/preferences';

const disabled = buildDisabledByUser([
  { user_id: 'admin-a', type: 'ops_error', enabled: false },
  { user_id: 'admin-b', type: 'blog', enabled: false },
]);

assert.equal(isTypeEnabledForUser(disabled, 'admin-a', 'blog'), true);
assert.equal(isTypeEnabledForUser(disabled, 'admin-a', 'ops_error'), false);
assert.equal(isTypeEnabledForUser(disabled, 'admin-c', 'ops_error'), true);

assert.equal(
  shouldDeliverNotificationType({
    type: 'ops_error',
    adminUserIds: ['admin-a'],
    disabledByUser: disabled,
  }),
  false,
);

assert.equal(
  shouldDeliverNotificationType({
    type: 'ops_error',
    adminUserIds: ['admin-a', 'admin-c'],
    disabledByUser: disabled,
  }),
  true,
);

assert.equal(
  shouldDeliverNotificationType({
    type: 'blog',
    adminUserIds: ['admin-b'],
    disabledByUser: disabled,
  }),
  false,
);

assert.equal(
  shouldDeliverNotificationType({
    type: 'newsletter',
    adminUserIds: [],
    disabledByUser: disabled,
  }),
  true,
);

const merged = mergePreferencesForUser([{ type: 'blog', enabled: false }]);
assert.equal(merged.find((row) => row.type === 'blog')?.enabled, false);
assert.equal(merged.find((row) => row.type === 'approval')?.enabled, true);

console.log('lib/admin/notifications/preferences.test.ts: ok');