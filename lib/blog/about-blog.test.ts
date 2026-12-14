import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import {
  ABOUT_BLOG_ANGLE_MAX,
  ABOUT_BLOG_CATEGORY_SLUG,
  ABOUT_BLOG_SOURCE_PREFIX,
  ABOUT_BLOG_TITLE_MIN,
  aboutBlogSourceEvent,
  findForbiddenAboutTerms,
} from '@/lib/blog/about-blog';

const REQUEST_ID = '3f2b8c1a-9b4e-4d5f-a6b7-8c9d0e1f2a3b';

assert.equal(ABOUT_BLOG_CATEGORY_SLUG, 'om-folkets-meninger');
assert.equal(ABOUT_BLOG_TITLE_MIN, 3);
assert.equal(ABOUT_BLOG_ANGLE_MAX, 600);
assert.ok(aboutBlogSourceEvent(REQUEST_ID).startsWith(ABOUT_BLOG_SOURCE_PREFIX));

assert.deepEqual(findForbiddenAboutTerms('Vi bruker ikke BankID her'), ['BankID']);
assert.deepEqual(findForbiddenAboutTerms('folkets stemmer i salen'), []);
assert.deepEqual(findForbiddenAboutTerms('Folkets Stemme var gammelt navn'), ['Folkets Stemme']);

const repoRoot = process.cwd();
const grep = execSync(
  `rg -l 'Tekstgenerering er ikke satt opp' --glob '!**/node_modules/**' || true`,
  { cwd: repoRoot, encoding: 'utf8' },
).trim();
assert.equal(
  grep,
  '',
  'Tekstgenerering er ikke satt opp should not appear anywhere in the repo',
);

console.log('lib/blog/about-blog.test.ts ok');