export function isAdminNyhetsbrevE2eMode(): boolean {
  return process.env['FM_ADMIN_NYHETSBREV_E2E'] === '1';
}