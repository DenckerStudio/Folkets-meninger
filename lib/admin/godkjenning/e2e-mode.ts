/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isGodkjenningQueueE2eMode(): boolean {
  return process.env['FM_GODKJENNING_QUEUE_E2E'] === '1';
}