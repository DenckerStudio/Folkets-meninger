import assert from 'node:assert/strict';
import { AUTH_SUPABASE_OTP_TEMPLATE_IDS } from './subjects';
import { gotrueMailerTemplatePublicUrl } from './template-files';

const base = 'http://fm-web:3000';

for (const id of AUTH_SUPABASE_OTP_TEMPLATE_IDS) {
  const url = gotrueMailerTemplatePublicUrl(base, id);
  assert.match(url, /^http:\/\//);
  assert.ok(url.endsWith(`/${id}.html`));
  assert.match(url, /\/gotrue-mailer-templates\//);
}

console.log('lib/email/auth-supabase/gotrue-deploy.test.ts: ok');