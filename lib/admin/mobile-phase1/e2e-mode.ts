/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isAdminMobilePhase1E2eMode(): boolean {
  return process.env['FM_ADMIN_MOBILE_PHASE1_E2E'] === '1';
}