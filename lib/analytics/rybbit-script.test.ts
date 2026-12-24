import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const scriptSrc = readFileSync(
  path.join(process.cwd(), 'lib/analytics/rybbit-script.tsx'),
  'utf8',
);
const layoutSrc = readFileSync(path.join(process.cwd(), 'app/layout.tsx'), 'utf8');

assert.match(scriptSrc, /\/api\/rybbit\/script\.js\?siteId=/);
assert.match(scriptSrc, /data-replay-mask-all-inputs="true"/);
assert.match(scriptSrc, /data-replay-mask-text-selectors=/);
assert.match(scriptSrc, /data-skip-patterns=/);
assert.match(scriptSrc, /\/admin\//);
assert.match(scriptSrc, /strategy="afterInteractive"/);
assert.match(scriptSrc, /isRybbitSiteIdConfigured/);

assert.match(layoutSrc, /<RybbitScript \/>/);

console.log('lib/analytics/rybbit-script.test.ts: ok');