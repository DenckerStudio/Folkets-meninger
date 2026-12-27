import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  formatSomeDraftValidationError,
  someDraftPatchSchema,
} from '@/lib/admin/publishing-studio/schemas';
import { publishingSomeDraftStorageErrorMessage } from '@/lib/admin/publishing-studio/service';

const invalid = someDraftPatchSchema.safeParse({ link_url: 'mangler-protokoll' });
assert.equal(invalid.success, false);
if (!invalid.success) {
  assert.match(formatSomeDraftValidationError(invalid.error), /Lenken/);
}

assert.match(
  publishingSomeDraftStorageErrorMessage({ code: '23505' }),
  /generasjonsnøkkel/,
);

const apiSrc = readFileSync(
  join(process.cwd(), 'lib/admin/publishing-studio/api.ts'),
  'utf8',
);
assert.match(apiSrc, /formatSomeDraftValidationError/);
assert.match(apiSrc, /updated\.error/);

console.log('lib/admin/publishing-studio/api-handlers.test.ts: ok');