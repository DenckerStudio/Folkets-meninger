import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GOTRUE_MAILER_TEMPLATE_URL_PATH } from '@/lib/email/auth-supabase/template-files';
import { AUTH_SUPABASE_OTP_TEMPLATE_IDS } from '@/lib/email/auth-supabase/subjects';
import { GET } from './route';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

async function run() {
  for (const id of AUTH_SUPABASE_OTP_TEMPLATE_IDS) {
    const filename = `${id}.html`;
    const res = await GET(new Request(`http://localhost${GOTRUE_MAILER_TEMPLATE_URL_PATH}/${filename}`), {
      params: Promise.resolve({ filename }),
    });
    assert.equal(res.status, 200, filename);
    assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
    const body = await res.text();
    const source = readFileSync(
      path.join(repoRoot, 'supabase/templates/auth', filename),
      'utf8',
    );
    assert.equal(body, source, `${filename} body must match file bytes (Go template unchanged)`);
    assert.match(body, /\{\{\s*\.Token\s*\}\}/);
    assert.match(body, /data-fm-auth-otp/);
  }

  const bad = await GET(new Request('http://localhost/gotrue-mailer-templates/evil.html'), {
    params: Promise.resolve({ filename: 'evil.html' }),
  });
  assert.equal(bad.status, 404);

  const middlewareSrc = readFileSync(path.join(repoRoot, 'middleware.ts'), 'utf8');
  const matcherBlock = middlewareSrc.match(/matcher:\s*\[([\s\S]*?)\],/)?.[1] ?? '';
  assert.doesNotMatch(matcherBlock, /gotrue-mailer-templates/);

  console.log('app/gotrue-mailer-templates/[filename]/route.test.ts: ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});