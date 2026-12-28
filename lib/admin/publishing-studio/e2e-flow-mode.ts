/** Kun CI/lokalt — aktiverer /e2e/publiseringsstudio-flow uten admin-innlogging. */
export function isPublishingStudioFlowE2eMode(): boolean {
  return process.env.FM_PUBLISHING_STUDIO_E2E_FLOW === '1';
}