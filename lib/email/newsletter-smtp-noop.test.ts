import assert from 'node:assert/strict';
import { sendNewsletterConfirmationEmail } from './nodemailer';

async function main() {
  const keys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'] as const;
  const saved: Partial<Record<(typeof keys)[number], string | undefined>> = {};
  for (const key of keys) {
    saved[key] = process.env[key];
    delete process.env[key];
  }

  try {
    const result = await sendNewsletterConfirmationEmail({
      to: 'bruker@example.com',
      confirmToken: 'confirm-token',
      unsubscribeToken: 'unsub-token',
    });
    assert.equal(result, false);
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  }
}

main()
  .then(() => console.log('newsletter-smtp-noop tests passed'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });