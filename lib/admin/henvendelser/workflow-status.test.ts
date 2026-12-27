import assert from 'node:assert/strict';
import {
  contactMessageStatusesForWorkflow,
  siteFeedbackStatusForWorkflow,
  workflowFromContactMessageStatus,
  workflowFromSiteFeedbackStatus,
} from '@/lib/admin/henvendelser/workflow-status';

assert.equal(siteFeedbackStatusForWorkflow('ulest'), 'ny');
assert.equal(siteFeedbackStatusForWorkflow('under_arbeid'), 'lest');
assert.equal(siteFeedbackStatusForWorkflow('lost'), 'besvart');

assert.deepEqual(contactMessageStatusesForWorkflow('lost'), ['besvart', 'arkivert']);
assert.equal(workflowFromSiteFeedbackStatus('ny'), 'ulest');
assert.equal(workflowFromContactMessageStatus('arkivert'), 'lost');

console.log('lib/admin/henvendelser/workflow-status.test.ts: ok');