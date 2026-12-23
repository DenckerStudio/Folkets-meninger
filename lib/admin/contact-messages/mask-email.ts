export function maskContactMessageEmail(email: string): string {
  const at = email.indexOf('@');
  if (at <= 1) return '•••@•••';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const maskedLocal =
    local.length <= 2 ? `${local[0]}•` : `${local.slice(0, 2)}•••${local.slice(-1)}`;
  const dot = domain.lastIndexOf('.');
  if (dot <= 0) return `${maskedLocal}@•••`;
  const domainName = domain.slice(0, dot);
  const tld = domain.slice(dot);
  const maskedDomain =
    domainName.length <= 2 ? `${domainName[0]}•` : `${domainName.slice(0, 1)}•••${domainName.slice(-1)}`;
  return `${maskedLocal}@${maskedDomain}${tld}`;
}