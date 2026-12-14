/** Maskerer lokal del av e-post for admin-liste (f.eks. «m•••@domene.no»). */
export function maskSiteFeedbackEmail(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return '•••';
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  if (!domain) return '•••';
  const first = local.charAt(0) || '•';
  return `${first}•••@${domain}`;
}