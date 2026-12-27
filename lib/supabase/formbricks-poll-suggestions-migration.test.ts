import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261227140000_formbricks_poll_suggestions.sql'),
  'utf8',
);

assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /REVOKE ALL/i);
assert.match(migration, /GRANT ALL ON TABLE public\.formbricks_poll_draft_suggestions TO service_role/i);
assert.match(migration, /approved_poll_id uuid REFERENCES public\.polls/i);
assert.match(migration, /is_admin\(\)/i);
assert.match(migration, /formbricks_approve_poll_suggestion/);
assert.match(migration, /FOR UPDATE/);
assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.formbricks_approve_poll_suggestion/);
assert.match(migration, /REVOKE ALL ON FUNCTION public\.formbricks_approve_poll_suggestion/);
assert.match(migration, /formbricks_update_poll_suggestion/);
assert.match(migration, /formbricks_question_too_long/);

console.log('lib/supabase/formbricks-poll-suggestions-migration.test.ts: ok');