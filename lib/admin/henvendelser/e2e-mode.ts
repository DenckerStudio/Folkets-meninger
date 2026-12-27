/** Runtime-only flag — bracket access avoids Next.js build-time inlining. */
export function isHenvendelserE2eMode(): boolean {
  return process.env['FM_ADMIN_HENVENDELSER_E2E'] === '1';
}

export function isBrukereDetailE2eMode(): boolean {
  return process.env['FM_ADMIN_BRUKERE_E2E'] === '1';
}