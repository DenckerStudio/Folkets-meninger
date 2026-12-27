import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'app/api/revalidate/home/route.ts'), 'utf8');
assert.match(src, /verifySignedRequest/);
assert.match(src, /revalidatePath/);

console.log('app/api/revalidate/home/route.test.ts ok');