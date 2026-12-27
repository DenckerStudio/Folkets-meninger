import assert from 'node:assert/strict';
import {
  parseSomeMotorOpsGenerateBody,
  runOptionsFromOpsBody,
  scopeToSourceKinds,
  SOME_MOTOR_NON_BLOG_SOURCE_KINDS,
} from '@/lib/admin/publishing-studio/some-motor/ops-request';

const ok = parseSomeMotorOpsGenerateBody({});
assert.equal(ok.ok, true);
if (ok.ok) {
  assert.equal(ok.body.scope, 'all');
  assert.equal(ok.body.sync, false);
  assert.equal(ok.body.excludeBlogSlugs, null);
}

const nonBlog = parseSomeMotorOpsGenerateBody({ scope: 'non_blog' });
const dry = parseSomeMotorOpsGenerateBody({ scope: 'non_blog', sync: true, dryRun: true });
assert.equal(dry.ok && dry.body.dryRun, true);
assert.equal(nonBlog.ok, true);
if (nonBlog.ok) {
  assert.deepEqual(scopeToSourceKinds('non_blog'), SOME_MOTOR_NON_BLOG_SOURCE_KINDS);
  const opts = runOptionsFromOpsBody(nonBlog.body);
  assert.deepEqual(opts.sourceKinds, SOME_MOTOR_NON_BLOG_SOURCE_KINDS);
  assert.equal(opts.excludeBlogSlugs, undefined);
}

const badScope = parseSomeMotorOpsGenerateBody({ scope: 'weekly' });
assert.equal(badScope.ok, false);

const exclude = parseSomeMotorOpsGenerateBody({
  scope: 'blog',
  excludeBlogSlugs: ['Min-Slug', 'annen-post'],
});
assert.equal(exclude.ok, true);
if (exclude.ok) {
  assert.equal(exclude.body.excludeBlogSlugs?.has('min-slug'), true);
  assert.equal(exclude.body.excludeBlogSlugs?.has('annen-post'), true);
  const opts = runOptionsFromOpsBody(exclude.body);
  assert.equal(opts.sourceKinds?.[0], 'blog');
  assert.equal(opts.excludeBlogSlugs?.size, 2);
}

const badExclude = parseSomeMotorOpsGenerateBody({
  scope: 'all',
  excludeBlogSlugs: [''],
});
assert.equal(badExclude.ok, false);

const notArray = parseSomeMotorOpsGenerateBody({ excludeBlogSlugs: 'nope' });
assert.equal(notArray.ok, false);

console.log('lib/admin/publishing-studio/some-motor/ops-request.test.ts: ok');