import { normalizeEmailOtp } from '@/lib/auth/email-otp';

export const EMAIL_OTP_LENGTH = 6;

export function otpToCells(otp: string): string[] {
  const digits = normalizeEmailOtp(otp).split('');
  return Array.from({ length: EMAIL_OTP_LENGTH }, (_, i) => digits[i] ?? '');
}

export function cellsToOtp(cells: readonly string[]): string {
  return cells.join('').replace(/\D/g, '').slice(0, EMAIL_OTP_LENGTH);
}

export function distributeOtpDigits(
  value: string,
  startIndex: number,
  currentCells: readonly string[],
): { cells: string[]; nextFocus: number } {
  const chars = normalizeEmailOtp(value).split('');
  const next = [...currentCells];
  if (!chars.length) {
    return { cells: next, nextFocus: Math.max(0, Math.min(EMAIL_OTP_LENGTH - 1, startIndex)) };
  }
  chars.forEach((c, k) => {
    const idx = startIndex + k;
    if (idx < EMAIL_OTP_LENGTH) {
      next[idx] = c;
    }
  });
  const end = Math.min(startIndex + chars.length, EMAIL_OTP_LENGTH);
  const nextFocus = end >= EMAIL_OTP_LENGTH ? EMAIL_OTP_LENGTH - 1 : end;
  return { cells: next, nextFocus };
}

export function applyOtpCellInput(
  cellIndex: number,
  raw: string,
  cells: readonly string[],
): { cells: string[]; nextFocus: number } | null {
  let clean = raw.replace(/\D/g, '');
  if (!clean) {
    return null;
  }
  if (clean.length === 2 && cells[cellIndex]) {
    clean = clean[0] === cells[cellIndex] ? clean[1]! : clean[0]!;
  }
  if (clean.length > 1) {
    return distributeOtpDigits(clean, cellIndex, cells);
  }
  const next = [...cells];
  next[cellIndex] = clean;
  return { cells: next, nextFocus: Math.min(cellIndex + 1, EMAIL_OTP_LENGTH - 1) };
}

export function applyOtpBackspace(
  cellIndex: number,
  cells: readonly string[],
): { cells: string[]; nextFocus: number } {
  const next = [...cells];
  if (next[cellIndex]) {
    next[cellIndex] = '';
    return { cells: next, nextFocus: cellIndex };
  }
  if (cellIndex > 0) {
    next[cellIndex - 1] = '';
    return { cells: next, nextFocus: cellIndex - 1 };
  }
  return { cells: next, nextFocus: 0 };
}