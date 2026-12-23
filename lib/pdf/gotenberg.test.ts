import assert from 'node:assert/strict';
import { convertHtmlToPdf } from '@/lib/pdf/gotenberg';

async function run() {
  const prev = process.env.GOTENBERG_URL;
  process.env.GOTENBERG_URL = '';

  const missing = await convertHtmlToPdf('<p>x</p>');
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.status, 503);
    assert.match(missing.message, /ikke tilgjengelig/i);
  }

  process.env.GOTENBERG_URL = 'http://127.0.0.1:9';

  const unreachable = await convertHtmlToPdf('<p>x</p>');
  assert.equal(unreachable.ok, false);
  if (!unreachable.ok) {
    assert.equal(unreachable.status, 503);
  }

  process.env.GOTENBERG_URL = prev;
}

run()
  .then(() => {
    console.log('lib/pdf/gotenberg.test.ts: ok');
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });