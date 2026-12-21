import assert from 'node:assert/strict';
import {
  adminUserCanHardDelete,
  adminUserHardDeleteBlockedReason,
} from '@/lib/admin/users/row-actions';
import type { AdminUserRow } from '@/lib/admin/users/types';

const base: AdminUserRow = {
  userId: 'u1',
  email: 'a@example.com',
  firstName: 'A',
  lastName: 'B',
  displayName: null,
  isAdmin: false,
  subscriptionTier: 'free',
  subscriptionStatus: null,
  subscriptionPeriodEnd: null,
  isDeactivated: false,
  createdAt: '2026-01-01',
  lastSignInAt: null,
};

assert.equal(adminUserCanHardDelete(base), true);
assert.equal(adminUserHardDeleteBlockedReason(base), null);

assert.equal(adminUserCanHardDelete({ ...base, email: null }), false);
assert.match(adminUserHardDeleteBlockedReason({ ...base, email: '' }) ?? '', /ingen e-post/i);

console.log('lib/admin/users/row-actions.test.ts: ok');