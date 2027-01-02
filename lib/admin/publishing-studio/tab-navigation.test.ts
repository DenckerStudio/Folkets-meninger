import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
import {
  publiseringsstudioHref,
  parsePublishingStudioTab,
  publiseringsstudioApprovalHref,
} from '@/lib/admin/publishing-studio/navigation';

assert.equal(parsePublishingStudioTab('some'), 'some');
assert.equal(publiseringsstudioHref('some').includes('fane='), false);
assert.match(publiseringsstudioHref('nyhetsbrev'), /fane=nyhetsbrev/);
assert.equal(publiseringsstudioApprovalHref({ type: 'vurdering', item: 'sammendrag:1' }),
  '/dashboard/admin/innhold/publiseringsstudio?fane=godkjenning&type=vurdering&item=sammendrag%3A1');

const pageSrc = readFileSync(join(repoRoot,'apps/admin/app/dashboard/admin/innhold/publiseringsstudio/page.tsx'),'utf8');
assert.match(pageSrc, /await requireAdminPage/);
assert.ok(pageSrc.indexOf("if (tab === 'godkjenning')") < pageSrc.indexOf('const capabilities = loadPublishingStudioCapabilities()'));
assert.match(pageSrc, /<PublishingStudioApprovalWorkspace>\s*<AdminGodkjenningClient embedded \/>/);
const legacyPageSrc = readFileSync(join(repoRoot,'apps/admin/app/dashboard/admin/godkjenning/page.tsx'),'utf8');
assert.match(legacyPageSrc, /const destination = publiseringsstudioApprovalHref\(await searchParams\)/);
assert.ok(legacyPageSrc.indexOf('await requireAdminPage(destination)') < legacyPageSrc.indexOf('redirect(destination)'));

const hookSrc = readFileSync(
  join(repoRoot, 'components/admin/publishing-studio/use-publishing-studio-tab.ts'),
  'utf8',
);
assert.doesNotMatch(hookSrc, /router\.replace\(/);
assert.match(hookSrc, /router\.push\(/);

console.log('lib/admin/publishing-studio/tab-navigation.test.ts: ok');