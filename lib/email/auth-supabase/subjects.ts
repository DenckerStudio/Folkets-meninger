/**
 * Norwegian subjects for GoTrue auth e-mails that carry a 6-digit OTP ({{ .Token }}).
 * Keep in sync with supabase/config.toml [auth.email.template.*] subject lines.
 */
export const AUTH_SUPABASE_OTP_EMAIL_SUBJECTS = {
  confirmation: 'Din bekreftelseskode til Folkets Meninger',
  magic_link: 'Din innloggingskode til Folkets Meninger',
  recovery: 'Din kode for å tilbakestille passord — Folkets Meninger',
  email_change: 'Bekreft ny e-postadresse — Folkets Meninger',
  reauthentication: 'Din bekreftelseskode til Folkets Meninger',
} as const;

export type AuthSupabaseOtpTemplateId = keyof typeof AUTH_SUPABASE_OTP_EMAIL_SUBJECTS;

export const AUTH_SUPABASE_OTP_TEMPLATE_IDS = Object.keys(
  AUTH_SUPABASE_OTP_EMAIL_SUBJECTS,
) as AuthSupabaseOtpTemplateId[];