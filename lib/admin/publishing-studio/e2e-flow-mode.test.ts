import assert from 'node:assert/strict';
import { isPublishingStudioFlowE2eMode } from '@/lib/admin/publishing-studio/e2e-flow-mode';

const env = process.env as Record<string, string | undefined>;

const prev = {
  flag: env.FM_PUBLISHING_STUDIO_E2E_FLOW,
  nodeEnv: env.NODE_ENV,
  ci: env.CI,
  gh: env.GITHUB_ACTIONS,
};

env.FM_PUBLISHING_STUDIO_E2E_FLOW = '1';
env.NODE_ENV = 'test';
assert.equal(isPublishingStudioFlowE2eMode(), true);

env.NODE_ENV = 'production';
env.CI = 'true';
assert.equal(isPublishingStudioFlowE2eMode(), true);

delete env.CI;
delete env.GITHUB_ACTIONS;
assert.equal(isPublishingStudioFlowE2eMode(), false);

if (prev.flag === undefined) delete env.FM_PUBLISHING_STUDIO_E2E_FLOW;
else env.FM_PUBLISHING_STUDIO_E2E_FLOW = prev.flag;
if (prev.nodeEnv === undefined) delete env.NODE_ENV;
else env.NODE_ENV = prev.nodeEnv;
if (prev.ci === undefined) delete env.CI;
else env.CI = prev.ci;
if (prev.gh === undefined) delete env.GITHUB_ACTIONS;
else env.GITHUB_ACTIONS = prev.gh;

console.log('lib/admin/publishing-studio/e2e-flow-mode.test.ts: ok');