import assert from 'node:assert/strict';
import type { PayloadRequest } from 'payload';
import { REVIEW_INTEREST_ONLY_CONTEXT } from '@/lib/reviewInterestFields';
import { contentFeedbackCaptureMainStatusBeforeChange } from '@/hooks/contentFeedbackWebhook';
import { preservePostOrigin } from '@/hooks/preservePostOrigin';
import { agentDraftGuard } from '@/hooks/agentDraftGuard';
import {
  constrainNonEditorAgentWrite,
  enforceDraftDataBeforeChange,
  enforceDraftDataBeforeValidate,
} from '@/hooks/nonEditorDraftEnforcement';
import { setPublishedAtOnPublish } from '@/hooks/setPublishedAtOnPublish';

function agentInterestReq(): PayloadRequest {
  return {
    user: { id: 1, role: 'agent' },
    context: { [REVIEW_INTEREST_ONLY_CONTEXT]: true },
    query: { draft: 'true' },
    payload: { logger: { error: () => {} } },
  } as unknown as PayloadRequest;
}

const baseData = {
  _status: 'draft' as const,
  featured: true,
  publishedAt: '2026-01-01T00:00:00.000Z',
  review: {
    state: 'til_vurdering',
    note: 'Redaksjonell merknad',
    interestScore: 72,
    interestRationale: 'Test',
    interestScoredAt: '2026-12-28T00:00:00.000Z',
    interestAiUsed: true,
  },
};

async function runPostsBeforeChangeChain(data: Record<string, unknown>) {
  const req = agentInterestReq();
  const hookArgs = {
    data: { ...data },
    req,
    operation: 'update' as const,
    collection: {} as never,
    context: req.context,
    originalDoc: {
      _status: 'draft',
      origin: 'manual',
      review: { state: 'til_vurdering', note: 'Redaksjonell merknad' },
    },
  };

  let current = hookArgs.data;
  current =
    (await contentFeedbackCaptureMainStatusBeforeChange({
      ...hookArgs,
      data: current,
    })) ?? current;
  current =
    (await preservePostOrigin({
      ...hookArgs,
      data: current,
    })) ?? current;
  current = agentDraftGuard({ ...hookArgs, data: current }) ?? current;
  current = enforceDraftDataBeforeChange({ ...hookArgs, data: current }) ?? current;
  current = setPublishedAtOnPublish({ ...hookArgs, data: current }) ?? current;
  return current as Record<string, unknown>;
}

const out = await runPostsBeforeChangeChain(baseData);
assert.equal(out.featured, true);
assert.equal(out.publishedAt, '2026-01-01T00:00:00.000Z');
assert.equal((out.review as { state?: string }).state, 'til_vurdering');
assert.equal((out.review as { note?: string }).note, 'Redaksjonell merknad');
assert.equal((out.review as { interestScore?: number }).interestScore, 72);

const validateOut = enforceDraftDataBeforeValidate({
  data: { ...baseData },
  req: agentInterestReq(),
  operation: 'update',
  collection: {} as never,
  context: agentInterestReq().context,
});
assert.equal((validateOut as { review?: { state?: string } }).review?.state, 'til_vurdering');

const guarded = constrainNonEditorAgentWrite(
  { ...baseData, featured: true },
  { user: { id: 1, role: 'agent' }, context: {} } as PayloadRequest,
  'change',
) as Record<string, unknown>;
assert.equal(guarded.featured, false);

console.log('cms/src/hooks/postsAgentInterestUpdateChain.test.ts ok');