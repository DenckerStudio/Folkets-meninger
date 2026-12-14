import assert from 'node:assert/strict';
import { sendSiteFeedbackEmail } from './nodemailer';

async function main() {
  const originalFeedbackInbox = process.env.FEEDBACK_INBOX_EMAIL;

  try {
    delete process.env.FEEDBACK_INBOX_EMAIL;

    const result = await sendSiteFeedbackEmail({
      email: 'bruker@example.com',
      category: 'annet',
      message: 'Testmelding uten inbox-env',
    });

    assert.equal(result, false);
  } finally {
    if (originalFeedbackInbox === undefined) {
      delete process.env.FEEDBACK_INBOX_EMAIL;
    } else {
      process.env.FEEDBACK_INBOX_EMAIL = originalFeedbackInbox;
    }
  }
}

main()
  .then(() => console.log('feedback-inbox-noop tests passed'))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });