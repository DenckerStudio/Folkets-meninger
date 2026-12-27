import nodemailer, { type Transporter } from 'nodemailer';
import { formatDateTime } from '@/lib/format/date';
import { digestEmailSubject } from '@/lib/notifications/digest';
import { getSmtpConfig, isSmtpConfigured } from '@/lib/email/smtp-config';
import { buildNewsletterConfirmationEmailContent } from '@/lib/newsletter/confirmation-email-content';
import {
  newsletterConfirmApiUrl,
  newsletterUnsubscribeApiUrl,
} from '@/lib/newsletter/urls';
import type { DigestFrequency } from '@/lib/notifications/channels';
import type { PreparedDigest } from '@/lib/notifications/enrichment';
import { contactMessageCategoryLabel, type ContactMessageCategoryId } from '@/lib/contact/categories';
import { STEMME_PLUS_MONTHLY_PRICE_NOK } from '@/lib/stemme-plus/constants';
import { transactionalEmailBrandLogoHtml } from '@/lib/email/brand-email-header';

let cachedTransporter: Transporter | null = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const { host, port, user, pass } = getSmtpConfig();

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return cachedTransporter;
}

export type WelcomeEmailInput = {
  to: string;
  name?: string | null;
};

export async function sendWelcomeEmail(input: WelcomeEmailInput) {
  const transporter = getTransporter();
  const { from } = getSmtpConfig();

  const subject = 'Velkommen til Folkets Meninger';
  const greeting = input.name?.trim() ? `Hei ${input.name.trim()}!` : 'Hei!';
  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5;">
      ${transactionalEmailBrandLogoHtml()}
      <h2>${greeting}</h2>
      <p>Takk for at du registrerte deg. Du kan nå følge saker, stemme og få varsler om det du bryr deg om.</p>
      <p>Hilsen<br/>Folkets Meninger</p>
    </div>
  `.trim();

  await transporter.sendMail({ from, to: input.to, subject, html });
}

export type RealtimeNotificationEmailInput = {
  to: string;
  subject: string;
  title: string;
  body?: string | null;
  url?: string | null;
};

export async function sendRealtimeNotificationEmail(input: RealtimeNotificationEmailInput) {
  const transporter = getTransporter();
  const { from } = getSmtpConfig();

  const link = input.url
    ? `<p><a href="${input.url}" target="_blank" rel="noreferrer">Åpne i Folkets Meninger</a></p>`
    : '';

  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5;">
      <h3 style="margin:0 0 12px 0;">${input.title}</h3>
      ${input.body ? `<p style="margin:0 0 12px 0;">${escapeHtml(input.body)}</p>` : ''}
      ${link}
    </div>
  `.trim();

  await transporter.sendMail({ from, to: input.to, subject: input.subject, html });
}

export type DigestEmailInput = {
  to: string;
  frequency: DigestFrequency;
  digest: PreparedDigest;
  weeklyOverviewHtmlBlock?: string | null;
};

export async function sendDigestEmail(input: DigestEmailInput) {
  const transporter = getTransporter();
  const { from } = getSmtpConfig();

  const subject = digestEmailSubject(input.frequency, input.digest.isTeaser);
  const html = buildDigestEmailHtml(input.digest, input.weeklyOverviewHtmlBlock);

  await transporter.sendMail({ from, to: input.to, subject, html });
}

function buildDigestEmailHtml(digest: PreparedDigest, weeklyOverviewHtmlBlock?: string | null): string {
  const sections: string[] = [];

  if (digest.groupedByChannel.length > 0) {
    for (const group of digest.groupedByChannel) {
      const items = group.items
        .map((item) => renderDigestItem(item, true))
        .join('');
      sections.push(`
        <h4 style="margin:16px 0 8px 0;font-size:14px;color:#374151;">${escapeHtml(group.label)}</h4>
        <ul style="padding-left:18px;margin:0;">${items}</ul>
      `);
    }
  } else {
    const list = digest.items.map((item) => renderDigestItem(item, digest.items.some((i) => i.body))).join('');
    sections.push(`<ul style="padding-left: 18px; margin: 0;">${list || '<li>Ingen nye varsler.</li>'}</ul>`);
  }

  const teaserNote = digest.isTeaser
    ? `<p style="margin:16px 0 0 0;font-size:13px;color:#6b7280;">Dette er en kort smakebit (maks ${digest.maxItems} saker). Med Stemme+ (${STEMME_PLUS_MONTHLY_PRICE_NOK} kr/mnd) får du full oppsummering med mer kontekst og sanntidsvarsler.</p>`
    : '';

  const weeklyBlock = weeklyOverviewHtmlBlock?.trim() ? weeklyOverviewHtmlBlock.trim() : '';

  return `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5;">
      <h3 style="margin:0 0 12px 0;">${digest.isTeaser ? 'Ukentlig smakebit' : 'Din oppsummering'}</h3>
      ${sections.join('')}
      ${teaserNote}
      ${weeklyBlock}
    </div>
  `.trim();
}

function renderDigestItem(
  item: { title: string; body?: string | null; url?: string | null; createdAt: string },
  includeBody: boolean,
): string {
  const safeTitle = escapeHtml(item.title);
  const link = item.url ? ` <a href="${item.url}" target="_blank" rel="noreferrer">Åpne</a>` : '';
  const body =
    includeBody && item.body
      ? `<div style="font-size:13px;color:#4b5563;margin-top:2px;">${escapeHtml(item.body)}</div>`
      : '';
  const date = formatDigestDate(item.createdAt);
  return `<li style="margin-bottom:8px;"><strong>${safeTitle}</strong>${link}${body}<div style="font-size:12px;color:#9ca3af;margin-top:2px;">${date}</div></li>`;
}

function formatDigestDate(iso: string): string {
  return formatDateTime(iso, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type SiteFeedbackEmailInput = {
  name?: string | null;
  email: string;
  category: string;
  message: string;
};

export type NewsletterConfirmationEmailInput = {
  to: string;
  confirmToken: string;
  unsubscribeToken: string;
};

/** Best-effort double opt-in for nyhetsbrev. Requires SMTP env. */
export async function sendNewsletterConfirmationEmail(
  input: NewsletterConfirmationEmailInput,
): Promise<boolean> {
  if (!isSmtpConfigured()) {
    return false;
  }

  const confirmUrl = newsletterConfirmApiUrl(input.confirmToken);
  const unsubscribeUrl = newsletterUnsubscribeApiUrl(input.unsubscribeToken);
  const content = buildNewsletterConfirmationEmailContent({ confirmUrl, unsubscribeUrl });

  try {
    const transporter = getTransporter();
    const { from } = getSmtpConfig();
    await transporter.sendMail({
      from,
      to: input.to,
      subject: content.subject,
      html: content.html,
      text: content.text,
      headers: {
        'List-Unsubscribe': `<${content.listUnsubscribe}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });
    return true;
  } catch (err) {
    console.warn(
      '[newsletter] confirmation email skipped',
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

/** Best-effort notify inbox for public “Gi innspill” form. Requires SMTP + FEEDBACK_INBOX_EMAIL. */
export async function sendSiteFeedbackEmail(input: SiteFeedbackEmailInput): Promise<boolean> {
  const to = process.env.FEEDBACK_INBOX_EMAIL?.trim();
  if (!to) {
    return false;
  }

  const transporter = getTransporter();
  const { from } = getSmtpConfig();

  const subject = `[Innspill] ${input.category} — ${input.email}`;
  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5;">
      <h2 style="margin:0 0 12px 0;">Nytt innspill</h2>
      <p style="margin:0 0 8px 0;"><strong>Kategori:</strong> ${escapeHtml(input.category)}</p>
      <p style="margin:0 0 8px 0;"><strong>Navn:</strong> ${escapeHtml(input.name?.trim() || 'Ikke oppgitt')}</p>
      <p style="margin:0 0 8px 0;"><strong>E-post:</strong> ${escapeHtml(input.email)}</p>
      <p style="margin:16px 0 0 0; white-space:pre-wrap;">${escapeHtml(input.message)}</p>
    </div>
  `.trim();

  await transporter.sendMail({
    from,
    to,
    replyTo: input.email,
    subject,
    html,
  });

  return true;
}

export type ContactMessageEmailInput = {
  name: string;
  email: string;
  category: ContactMessageCategoryId;
  subject: string | null;
  message: string;
  pageUrl: string | null;
};

/** Best-effort notify inbox for «Kontakt oss». SMTP + CONTACT_INBOX_EMAIL (fallback FEEDBACK_INBOX_EMAIL). */
export async function sendContactMessageEmail(input: ContactMessageEmailInput): Promise<boolean> {
  const to =
    process.env.CONTACT_INBOX_EMAIL?.trim() || process.env.FEEDBACK_INBOX_EMAIL?.trim();
  if (!to || !isSmtpConfigured()) {
    return false;
  }

  const transporter = getTransporter();
  const { from } = getSmtpConfig();

  const categoryLabel = contactMessageCategoryLabel(input.category);
  const subjectLine = input.subject?.trim()
    ? `[Kontakt] ${categoryLabel} — ${input.subject.trim()}`
    : `[Kontakt] ${categoryLabel} — ${input.email}`;

  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5;">
      <h2 style="margin:0 0 12px 0;">Ny kontaktmelding</h2>
      <p style="margin:0 0 8px 0;"><strong>Kategori:</strong> ${escapeHtml(categoryLabel)}</p>
      <p style="margin:0 0 8px 0;"><strong>Navn:</strong> ${escapeHtml(input.name)}</p>
      <p style="margin:0 0 8px 0;"><strong>E-post:</strong> ${escapeHtml(input.email)}</p>
      ${input.subject?.trim() ? `<p style="margin:0 0 8px 0;"><strong>Emne:</strong> ${escapeHtml(input.subject.trim())}</p>` : ''}
      ${input.pageUrl?.trim() ? `<p style="margin:0 0 8px 0;"><strong>Side:</strong> ${escapeHtml(input.pageUrl.trim())}</p>` : ''}
      <p style="margin:16px 0 0 0; white-space:pre-wrap;">${escapeHtml(input.message)}</p>
    </div>
  `.trim();

  await transporter.sendMail({
    from,
    to,
    replyTo: input.email,
    subject: subjectLine,
    html,
  });

  return true;
}

export type OpsNotificationEmailInput = {
  to: string;
  subject: string;
  text: string;
};

export type OpsAlertEmailInput = OpsNotificationEmailInput;

export async function sendOpsNotificationEmail(input: OpsNotificationEmailInput) {
  const transporter = getTransporter();
  const { from } = getSmtpConfig();
  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.5;">
      <h3 style="margin:0 0 12px 0;">${escapeHtml(input.subject)}</h3>
      <pre style="margin:0;white-space:pre-wrap;font-family:inherit;">${escapeHtml(input.text)}</pre>
    </div>
  `.trim();

  await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html,
  });
}

export async function sendOpsAlertEmail(input: OpsAlertEmailInput) {
  return sendOpsNotificationEmail(input);
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

