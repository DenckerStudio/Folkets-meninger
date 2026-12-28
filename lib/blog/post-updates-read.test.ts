import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const readSrc = readFileSync(join(process.cwd(), 'lib/blog/post-updates-read.ts'), 'utf8');
const pageSrc = readFileSync(join(process.cwd(), 'app/blogg/[slug]/page.tsx'), 'utf8');

assert.match(
  readSrc,
  /post-updates[\s\S]*catch \(error\)[\s\S]*return \[\]/,
  'post-updates CMS-feil skal gi tom liste, ikke kaste videre',
);
assert.match(pageSrc, /listVisibleBlogPostUpdatesForSlug\(slug\)\.catch\(\(\) => \[\]\)/);

console.log('lib/blog/post-updates-read.test.ts: ok');