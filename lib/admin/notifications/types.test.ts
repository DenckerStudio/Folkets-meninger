import assert from 'node:assert/strict';
import { notifyAdminInputSchema } from '@/lib/admin/notifications/types';

const ok = notifyAdminInputSchema.safeParse({
  type: 'ops_error',
  severity: 'error',
  title: 'Driftsfeil',
  body: 'Pipeline feilet',
  url: '/dashboard/admin/drift',
});
assert.equal(ok.success, true);

const absoluteUrl = notifyAdminInputSchema.safeParse({
  type: 'ops_error',
  severity: 'error',
  title: 'Driftsfeil',
  body: 'Pipeline feilet',
  url: 'https://evil.example/x',
});
assert.equal(absoluteUrl.success, false);

const backslashBypass = notifyAdminInputSchema.safeParse({
  type: 'ops_error',
  severity: 'error',
  title: 'Driftsfeil',
  body: 'Pipeline feilet',
  url: '/\\evil.example',
});
assert.equal(backslashBypass.success, false);

const badType = notifyAdminInputSchema.safeParse({
  type: 'unknown',
  severity: 'info',
  title: 'T',
  body: 'B',
});
assert.equal(badType.success, false);

const emptyTitle = notifyAdminInputSchema.safeParse({
  type: 'blog',
  severity: 'info',
  title: '   ',
  body: 'Innhold',
});
assert.equal(emptyTitle.success, false);

const nullUrl = notifyAdminInputSchema.safeParse({
  type: 'blog',
  severity: 'info',
  title: 'Ny blogg',
  body: 'Venter godkjenning',
  url: null,
});
assert.equal(nullUrl.success, true);
if (nullUrl.success) assert.equal(nullUrl.data.url, null);

console.log('lib/admin/notifications/types.test.ts: ok');