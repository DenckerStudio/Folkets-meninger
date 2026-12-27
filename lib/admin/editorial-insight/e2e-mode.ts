/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isEditorialInsight2cE2eMode(): boolean {
  return process.env['FM_ADMIN_MODERNIZATION_2C_E2E'] === '1';
}