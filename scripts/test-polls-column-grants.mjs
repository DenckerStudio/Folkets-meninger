// Run from the repo root with this file copied next to a temporary PGlite installation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const sql = readFileSync('supabase/migrations/20261231120000_polls_public_columns.sql', 'utf8');
const service = readFileSync('lib/polls/service.ts', 'utf8');
const fields = service.match(/const POLL_LIST_SELECT\s*=\s*'([^']+)'/)[1].split(', ');
assert.equal(fields.length, 13);
await db.exec(`
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE ROLE inherited_reader;
  CREATE ROLE optional_reader;
  GRANT inherited_reader TO authenticated;
  GRANT optional_reader TO anon WITH INHERIT FALSE, SET TRUE;
  CREATE TABLE public.polls (
    ${fields.map((field) => field + ' text').join(', ')},
    generation_metadata jsonb, created_by uuid, citizen_initiative_id uuid, "Extra Field" text
  );
  GRANT SELECT (created_by) ON public.polls TO anon;
  GRANT SELECT (citizen_initiative_id) ON public.polls TO authenticated;
  GRANT SELECT ("Extra Field") ON public.polls TO PUBLIC;
`);

async function readable(role) {
  const { rows } = await db.query(`
    SELECT attname FROM pg_attribute
    WHERE attrelid = 'public.polls'::regclass AND attnum > 0 AND NOT attisdropped
      AND has_column_privilege($1::name, 'public.polls', attname, 'SELECT')
    ORDER BY attnum
  `, [role]);
  return rows.map((row) => row.attname);
}

assert.deepEqual(await readable('anon'), ['created_by', 'Extra Field']);
assert.deepEqual(await readable('authenticated'), ['citizen_initiative_id', 'Extra Field']);
for (const [role, column] of [
  ['inherited_reader', 'created_by'],
  ['optional_reader', 'citizen_initiative_id'],
]) {
  await db.exec(`GRANT SELECT (${column}) ON public.polls TO ${role}`);
  const roles = ['anon', 'authenticated', 'service_role', role];
  const before = await Promise.all(roles.map(readable));
  await assert.rejects(db.exec(sql), new RegExp('Unexpected polls access to ' + column));
  await db.exec('ROLLBACK');
  assert.deepEqual(await Promise.all(roles.map(readable)), before);
  await db.exec(`REVOKE SELECT (${column}) ON public.polls FROM ${role}`);
}

await db.exec(sql);
await db.exec(sql);
for (const role of ['anon', 'authenticated']) assert.deepEqual(await readable(role), fields);
assert.deepEqual(await readable('service_role'), [
  ...fields, 'generation_metadata', 'created_by', 'citizen_initiative_id', 'Extra Field',
]);
await db.close();
console.log('Poll column contract, rollback for inherited and optional roles, and repeat apply passed');
