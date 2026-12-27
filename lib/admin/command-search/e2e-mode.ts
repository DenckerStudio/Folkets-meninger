/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isAdminCommandSearchE2eMode(): boolean {
  return process.env['FM_ADMIN_COMMAND_SEARCH_E2E'] === '1';
}