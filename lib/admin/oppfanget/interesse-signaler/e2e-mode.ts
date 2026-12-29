function isCiRuntime(): boolean {
  return process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true';
}

/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isOppfangetInteresseE2eMode(): boolean {
  if (process.env['FM_ADMIN_OPPFANGET_INTERESSE_E2E'] !== '1') return false;
  if (process.env.NODE_ENV !== 'production') return true;
  return isCiRuntime();
}