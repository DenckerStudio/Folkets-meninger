const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmailOtp(value: string): string {
  return value.replace(/\D/g, '').slice(0, 6);
}

export function isValidEmailForOtp(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function isCompleteEmailOtp(token: string): boolean {
  return /^\d{6}$/.test(normalizeEmailOtp(token));
}

export function mapEmailOtpError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('expired')) {
    return 'Koden er utløpt. Be om en ny kode.';
  }
  if (lower.includes('invalid') || lower.includes('token')) {
    return 'Koden stemmer ikke. Sjekk e-posten og prøv igjen.';
  }
  if (lower.includes('rate') || lower.includes('too many')) {
    return 'For mange forsøk. Vent litt før du ber om ny kode.';
  }
  return 'Kunne ikke bekrefte koden. Prøv igjen.';
}