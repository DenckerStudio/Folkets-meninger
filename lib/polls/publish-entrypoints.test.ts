import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), 'utf8');
}

const publishImports = [
  read('apps/admin/app/api/admin/polls/route.ts'),
  read('lib/admin/research/topic-sak-poll.ts'),
];

assert.match(publishImports[0], /requireAdmin/);
assert.match(publishImports[0], /publishPoll/);
assert.match(publishImports[1], /adminPublishStortingetPoll/);

assert.doesNotMatch(read('lib/polls/threshold/run.ts'), /publishPoll\(/);
assert.match(read('lib/polls/threshold/run.ts'), /status: 'draft'/);

console.log('lib/polls/publish-entrypoints.test.ts ok');