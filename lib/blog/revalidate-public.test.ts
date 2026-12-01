import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'lib/blog/revalidate-public.ts'), 'utf8');
assert.match(src, /revalidateTag\('blog'\)/);
assert.match(src, /revalidateTag\(`blog:\$\{slug\}`\)/);
assert.match(src, /revalidatePath\(routes\.blogg\)/);
assert.match(src, /revalidatePath\(routes\.bloggPost\(slug\)\)/);

console.log('lib/blog/revalidate-public.test.ts ok');