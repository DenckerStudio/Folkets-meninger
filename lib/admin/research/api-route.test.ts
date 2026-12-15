import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isResearchApiAction, RESEARCH_API_ACTIONS } from '@/lib/admin/research/actions';
import { signResearchWebhookPayload } from '@/lib/admin/research/webhook';

const actionRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/research/[clusterId]/[action]/route.ts'),
  'utf-8',
);
const feedbackRoute = readFileSync(
  join(process.cwd(), 'apps/admin/app/api/admin/research/feedback/route.ts'),
  'utf-8',
);

assert.match(actionRoute, /requireAdmin\(\)/);
assert.match(actionRoute, /isResearchApiAction\(action\)/);
assert.match(actionRoute, /result\.httpStatus/);
assert.match(actionRoute, /message: result\.message/);
assert.match(actionRoute, /status: 409/);
assert.match(actionRoute, /RESEARCH_API_ERROR_CODES\.briefActive/);
assert.match(actionRoute, /RESEARCH_API_ERROR_CODES\.requestConflict/);
assert.match(actionRoute, /researchApiErrorMessage/);
assert.match(actionRoute, /parseClientResearchRequestId/);
assert.match(actionRoute, /created: result\.created/);
assert.match(feedbackRoute, /requireAdmin\(\)/);
assert.match(feedbackRoute, /status: 501/);
assert.match(feedbackRoute, /Ikke tilgjengelig ennå/);

assert.deepEqual(RESEARCH_API_ACTIONS, ['deepen', 'blog']);
assert.equal(isResearchApiAction('reel'), false);
assert.equal(isResearchApiAction('deepen'), true);
assert.equal(isResearchApiAction('invalid'), false);

const sigA = signResearchWebhookPayload('secret', '1', '{"x":1}');
const sigB = signResearchWebhookPayload('secret', '2', '{"x":1}');
assert.notEqual(sigA, sigB);

console.log('admin/research/api-route.test.ts: ok');
