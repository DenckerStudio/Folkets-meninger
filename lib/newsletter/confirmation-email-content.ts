export type NewsletterConfirmationEmailContentInput = {
  confirmUrl: string;
  unsubscribeUrl: string;
};

export function buildNewsletterConfirmationEmailContent(
  input: NewsletterConfirmationEmailContentInput,
): { subject: string; html: string; text: string; listUnsubscribe: string } {
  const subject = 'Bekreft påmelding til nyhetsbrevet — Folkets Meninger';
  const listUnsubscribe = input.unsubscribeUrl;

  const text = [
    'Hei!',
    '',
    'Du (eller noen med denne adressen) meldte seg på nyhetsbrevet fra Folkets Meninger.',
    'Bekreft påmeldingen ved å åpne lenken under innen 48 timer:',
    input.confirmUrl,
    '',
    'Vil du ikke motta nyhetsbrev, kan du ignorere denne e-posten eller melde deg av her:',
    input.unsubscribeUrl,
    '',
    'Hilsen',
    'Folkets Meninger',
  ].join('\n');

  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5; font-size: 15px;">
      <p>Hei!</p>
      <p>Du (eller noen med denne adressen) meldte seg på nyhetsbrevet fra Folkets Meninger.</p>
      <p>
        <a href="${escapeAttr(input.confirmUrl)}" target="_blank" rel="noreferrer">Bekreft påmeldingen</a>
        — lenken utløper etter 48 timer.
      </p>
      <p style="font-size: 13px; color: #4b5563;">
        Vil du ikke motta nyhetsbrev, kan du ignorere denne e-posten eller
        <a href="${escapeAttr(input.unsubscribeUrl)}">melde deg av</a>.
      </p>
      <p>Hilsen<br/>Folkets Meninger</p>
    </div>
  `.trim();

  return { subject, html, text, listUnsubscribe };
}

function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}