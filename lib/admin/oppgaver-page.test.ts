import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL,
  ADMIN_OPPGAVER_VIKUNJA_URL,
} from '@/lib/admin/nav';
import { routes } from '@/lib/routes';

const root = process.cwd();

const page = readFileSync(join(root, 'app/dashboard/admin/oppgaver/page.tsx'), 'utf8');
const client = readFileSync(
  join(root, 'app/dashboard/admin/oppgaver/admin-oppgaver-client.tsx'),
  'utf8',
);

assert.doesNotMatch(page, /\bredirect\s*\(/);
assert.match(page, /\bawait requireAdminPage\(/);
assert.match(page, new RegExp(`requireAdminPage\\(routes\\.adminOppgaver\\)`));
assert.equal(routes.adminOppgaver, '/dashboard/admin/oppgaver');

assert.match(client, /href=\{ADMIN_OPPGAVER_VIKUNJA_URL\}/);
assert.equal(ADMIN_OPPGAVER_VIKUNJA_URL, 'https://oppgaver.heyklever.app');
assert.match(client, /rel="noopener noreferrer"/);
assert.match(client, /target="_blank"/);
assert.match(client, /aria-label=\{ADMIN_OPPGAVER_VIKUNJA_ARIA_LABEL\}/);
assert.match(client, /ExternalLink[^>]*aria-hidden="true"/);
assert.match(client, /AdminBackLink/);
assert.match(client, />Oppgaver</);

console.log('admin/oppgaver-page.test.ts: ok');