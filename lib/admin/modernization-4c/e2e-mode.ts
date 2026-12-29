function isCiRuntime(): boolean {
  return process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
}

/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isAdminModernization4cE2eMode(): boolean {
  if (process.env['FM_ADMIN_MODERNIZATION_4C_E2E'] !== '1') return false;
  if (process.env.NODE_ENV !== 'production') return true;
  return isCiRuntime();
}