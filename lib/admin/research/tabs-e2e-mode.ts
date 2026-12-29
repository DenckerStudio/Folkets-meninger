function isCiRuntime(): boolean {
  const ci = process.env.CI;
  return ci === 'true' || ci === '1' || process.env.GITHUB_ACTIONS === 'true';
}

/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isResearchTabsE2eMode(): boolean {
  if (process.env['FM_ADMIN_RESEARCH_TABS_E2E'] !== '1') return false;
  if (process.env.NODE_ENV !== 'production') return true;
  return isCiRuntime();
}