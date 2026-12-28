/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isEditorialInsight2cE2eMode(): boolean {
  if (process.env['FM_ADMIN_MODERNIZATION_2C_E2E'] !== '1') return false;
  if (process.env['NODE_ENV'] === 'production' && process.env['CI'] !== 'true') {
    return false;
  }
  return true;
}