import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), 'utf8');
}

const pollRetired = read('components/polls/poll-retired-notice.tsx');
assert.match(pollRetired, /SYSTEM_POLL_SHARE_RETIRED_TITLE/);
assert.match(pollRetired, /routes\.saker/);

const adminForslag = read('apps/admin/app/dashboard/admin/data/appens-fremtid/admin-forslag-client.tsx');
const changelogAdmin = read('components/admin/app-future/changelog-published-panel.tsx');
assert.match(adminForslag, /from '@\/components\/dashboard\/empty-state'/);
assert.match(adminForslag, /Ingen forslag i denne listen ennå/);
assert.match(changelogAdmin, /Ingen endringslogg ennå/);
assert.doesNotMatch(
  adminForslag,
  /rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground/,
);

const adminBrukere = read('apps/admin/app/dashboard/admin/brukere/admin-brukere-client.tsx');
assert.match(
  adminBrukere,
  /from '@\/components\/(dashboard\/empty-state|admin\/animated\/admin-empty-state)'/,
);
assert.match(adminBrukere, /Ingen administratorer funnet/);

const stemmePlusPage = read('apps/admin/app/dashboard/admin/brukere/stemme-plus/page.tsx');
assert.doesNotMatch(stemmePlusPage, /DashboardPage/);
assert.match(stemmePlusPage, /StemmePlusAdmin/);

const chatPage = read('app/dashboard/chat/page.tsx');
assert.match(chatPage, /redirect\(`\$\{routes\.saker\}\?\$\{chatDeepLinkQuery\(sak\)\}`\)/);

const orbCss = read('components/chat/chat-orb.css');
assert.match(orbCss, /z-index:\s*80/);
const chatPanel = read('components/chat/chat-panel.tsx');
assert.match(chatPanel, /z-\[90\]/);
assert.match(chatPanel, /STATUS_LOAD_TIMEOUT_MS/);
assert.match(chatPanel, /guestGate\(\)/);

console.log('dashboard/empty-state-surfaces.test.ts: ok retired poll + admin empties + chat redirect');
