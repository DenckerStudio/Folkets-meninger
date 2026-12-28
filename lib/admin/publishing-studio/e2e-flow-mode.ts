/** Kun CI/lokalt — aktiverer /e2e/publiseringsstudio-flow uten admin-innlogging. */
export function isPublishingStudioFlowE2eMode(): boolean {
  if (process.env['FM_PUBLISHING_STUDIO_E2E_FLOW'] !== '1') return false;
  if (process.env['NODE_ENV'] !== 'production') return true;
  return process.env['CI'] === 'true' || process.env['GITHUB_ACTIONS'] === 'true';
}