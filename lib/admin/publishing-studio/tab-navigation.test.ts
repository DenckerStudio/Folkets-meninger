import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
import {
  publiseringsstudioHref,
  parsePublishingStudioTab,
} from '@/lib/admin/publishing-studio/navigation';

assert.equal(parsePublishingStudioTab('some'), 'some');
assert.equal(publiseringsstudioHref('some').includes('fane='), false);
assert.match(publiseringsstudioHref('nyhetsbrev'), /fane=nyhetsbrev/);

const hookSrc = readFileSync(
  join(repoRoot, 'components/admin/publishing-studio/use-publishing-studio-tab.ts'),
  'utf8',
);
assert.doesNotMatch(hookSrc, /router\.replace\(/);
assert.match(hookSrc, /router\.push\(/);

console.log('lib/admin/publishing-studio/tab-navigation.test.ts: ok');