export function isAdminDriftE2eMode(): boolean {
  return process.env.FM_ADMIN_DRIFT_E2E === '1';
}