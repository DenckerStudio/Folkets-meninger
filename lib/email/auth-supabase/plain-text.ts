import type { AuthSupabaseOtpTemplateId } from './subjects';

export type AuthSupabasePlainTextVars = {
  token: string;
  siteUrl: string;
  email?: string;
  newEmail?: string;
  confirmationUrl?: string;
};

function loginPath(siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, '');
  return `${base}/auth/login`;
}

export function buildAuthSupabaseOtpPlainText(
  templateId: AuthSupabaseOtpTemplateId,
  vars: AuthSupabasePlainTextVars,
): string {
  const footer = [
    '',
    'Del ikke koden med andre. Den utløper etter kort tid.',
    'Hvis du ikke ba om denne e-posten, kan du ignorere den.',
    '',
    'Hilsen',
    'Folkets Meninger',
  ];

  switch (templateId) {
    case 'magic_link':
      return [
        'Hei!',
        '',
        'Du ba om å logge inn på Folkets Meninger med e-post. Skriv inn koden under på innloggingssiden:',
        '',
        vars.token,
        '',
        `Innlogging: ${loginPath(vars.siteUrl)}`,
        ...(vars.confirmationUrl
          ? ['', 'Alternativt kan du logge inn med denne lenken:', vars.confirmationUrl]
          : []),
        ...footer,
      ].join('\n');

    case 'confirmation':
      return [
        'Hei!',
        '',
        'Bruk koden under for å bekrefte e-postadressen din og fullføre registreringen på Folkets Meninger:',
        '',
        vars.token,
        '',
        ...(vars.confirmationUrl
          ? [`Du kan også bekrefte med denne lenken:`, vars.confirmationUrl, '']
          : []),
        ...footer,
      ].join('\n');

    case 'recovery':
      return [
        'Hei!',
        '',
        'Vi fikk en forespørsel om å tilbakestille passordet ditt på Folkets Meninger.',
        'Bruk koden under, eller lenken hvis du foretrekker det:',
        '',
        vars.token,
        '',
        ...(vars.confirmationUrl ? [`Lenke for nytt passord:`, vars.confirmationUrl, ''] : []),
        ...footer,
      ].join('\n');

    case 'email_change':
      return [
        'Hei!',
        '',
        `Du ba om å endre e-postadressen på Folkets Meninger til ${vars.newEmail ?? 'en ny adresse'}.`,
        'Bekreft med koden under:',
        '',
        vars.token,
        '',
        ...(vars.confirmationUrl ? [`Eller bekreft via lenke:`, vars.confirmationUrl, ''] : []),
        ...footer,
      ].join('\n');

    case 'reauthentication':
      return [
        'Hei!',
        '',
        'For å fortsette må du bekrefte at det er deg. Skriv inn koden under:',
        '',
        vars.token,
        '',
        ...footer,
      ].join('\n');

    default: {
      const _exhaustive: never = templateId;
      return _exhaustive;
    }
  }
}