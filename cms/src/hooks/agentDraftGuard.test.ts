import assert from 'node:assert/strict';
import type { PayloadRequest } from 'payload';
import { REVIEW_INTEREST_ONLY_CONTEXT } from '@/lib/reviewInterestFields';
import { agentDraftGuard } from './agentDraftGuard';

function req(role: string, context?: Record<string, unknown>): PayloadRequest {
  return { user: { id: 1, role }, context: context ?? {} } as unknown as PayloadRequest;
}

const base = {
  title: 't',
  slug: 's',
  featured: true,
  publishedAt: '2026-01-01T00:00:00.000Z',
};

const run = (role: string, data: Record<string, unknown>) =>
  agentDraftGuard({
    data: { ...data },
    req: req(role),
    operation: 'create',
    collection: {} as never,
    context: {},
  });

const agentOut = run('agent', base) as Record<string, unknown>;
assert.equal(agentOut._status, 'draft');
assert.equal(agentOut.featured, false);
assert.equal(agentOut.publishedAt, undefined);

const interestOut = agentDraftGuard({
  data: {
    ...base,
    review: { state: 'til_vurdering', interestScore: 50 },
  },
  req: req('agent', { [REVIEW_INTEREST_ONLY_CONTEXT]: true }),
  operation: 'update',
  collection: {} as never,
  context: { [REVIEW_INTEREST_ONLY_CONTEXT]: true },
}) as Record<string, unknown>;
assert.equal(interestOut.featured, true);
assert.equal((interestOut.review as { state?: string }).state, 'til_vurdering');

console.log('cms/src/hooks/agentDraftGuard.test.ts ok');
