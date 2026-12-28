function isCiRuntime(): boolean {
  return process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
}

/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isAdminDatakilderIndeksE2eMode(): boolean {
  if (process.env['FM_ADMIN_DATAKILDER_INDEKS_E2E'] !== '1') return false;
  if (process.env.NODE_ENV !== 'production') return true;
  return isCiRuntime();
}