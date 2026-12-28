import assert from 'node:assert/strict';

export async function expectNextRedirect(
  run: () => unknown | Promise<unknown>,
  urlMatcher: string | RegExp,
): Promise<void> {
  try {
    await run();
    assert.fail('expected redirect');
  } catch (error: unknown) {
    const digest =
      typeof error === 'object' && error !== null && 'digest' in error
        ? String((error as { digest: string }).digest)
        : '';
    assert.match(digest, /^NEXT_REDIRECT;/);
    const target = digest.split(';')[2] ?? '';
    if (typeof urlMatcher === 'string') {
      assert.ok(target.includes(urlMatcher), `expected ${urlMatcher} in ${target}`);
    } else {
      assert.match(target, urlMatcher);
    }
  }
}