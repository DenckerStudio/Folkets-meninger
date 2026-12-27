import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAuthSupabaseOtpPlainText } from './plain-text';
import {
  assertOtpContiguousInHtml,
  assertPlainTextOtpContiguous,
  renderSupabaseEmailTemplateForTest,
} from './render-test-helpers';
import {
  AUTH_SUPABASE_OTP_EMAIL_SUBJECTS,
  AUTH_SUPABASE_OTP_TEMPLATE_IDS,
} from './subjects';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const templatesDir = path.join(repoRoot, 'supabase/templates/auth');
const configToml = fs.readFileSync(path.join(repoRoot, 'supabase/config.toml'), 'utf8');

const sampleOtp = '012345';

for (const id of AUTH_SUPABASE_OTP_TEMPLATE_IDS) {
  const htmlPath = path.join(templatesDir, `${id}.html`);
  assert.ok(fs.existsSync(htmlPath), `missing template ${htmlPath}`);

  const raw = fs.readFileSync(htmlPath, 'utf8');
  assert.match(raw, /\{\{\s*\.Token\s*\}\}/, `${id}.html must include {{ .Token }}`);
  assert.match(
    raw,
    /data-fm-auth-otp/,
    `${id}.html must mark the OTP block with data-fm-auth-otp`,
  );
  assert.doesNotMatch(
    raw,
    /\{\{\s*\.Token\s*\}\}[^<]*<[^>]+>[^<]*\{\{/,
    `${id}.html must not split {{ .Token }} across elements`,
  );

  const rendered = renderSupabaseEmailTemplateForTest(raw, { Token: sampleOtp });
  assertOtpContiguousInHtml(rendered, sampleOtp);

  const plain = buildAuthSupabaseOtpPlainText(id, {
    token: sampleOtp,
    siteUrl: 'https://www.folkets-meninger.no',
    confirmationUrl: 'https://example.com/verify',
    newEmail: 'ny@eksempel.no',
  });
  assertPlainTextOtpContiguous(plain, sampleOtp);

  const subject = AUTH_SUPABASE_OTP_EMAIL_SUBJECTS[id];
  const configBlock = `[auth.email.template.${id}]`;
  assert.ok(configToml.includes(configBlock), `config.toml must declare ${configBlock}`);
  assert.ok(
    configToml.includes(`subject = "${subject}"`),
    `config.toml subject for ${id} must match lib/email/auth-supabase/subjects.ts`,
  );
  assert.ok(
    configToml.includes(`content_path = "./supabase/templates/auth/${id}.html"`),
    `config.toml content_path for ${id} must resolve from repo root (supabase db start)`,
  );
}

const plainTxtDir = path.join(templatesDir, 'plain');
for (const id of AUTH_SUPABASE_OTP_TEMPLATE_IDS) {
  const textPath = path.join(plainTxtDir, `${id}.txt`);
  assert.ok(fs.existsSync(textPath), `missing plain reference ${textPath}`);
  const rendered = renderSupabaseEmailTemplateForTest(fs.readFileSync(textPath, 'utf8'), {
    Token: sampleOtp,
  });
  assertPlainTextOtpContiguous(rendered, sampleOtp);
}

console.log('lib/email/auth-supabase/templates.test.ts: ok');