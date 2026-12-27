/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isFormbricksE2eMode(): boolean {
  return process.env['FM_FORMBRICKS_E2E'] === '1';
}