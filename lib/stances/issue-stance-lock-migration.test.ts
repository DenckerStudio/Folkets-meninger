import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215220000_issue_stance_lock_closed.sql'),
  'utf8',
);

assert.match(migration, /FUNCTION public\.is_issue_stance_locked\(p_issue_id text\)/i);
assert.match(migration, /ferdigbehandlet IS TRUE/i);
assert.match(migration, /stortinget_hearings h/i);
assert.match(migration, /issue_stances_reject_when_locked/i);
assert.match(migration, /REVOKE ALL ON FUNCTION public\.is_issue_stance_locked\(text\)/i);
assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.set_issue_stance\(uuid, text, text, text, text\) TO service_role/i);

console.log('lib/stances/issue-stance-lock-migration.test.ts: ok');