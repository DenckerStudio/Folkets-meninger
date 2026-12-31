// Copy this file beside a temporary @electric-sql/pglite installation and run from repo root.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const db = new PGlite();
const migration = (name) => readFileSync('supabase/migrations/' + name + '.sql', 'utf8');
const old = migration('20261102103527_hide_retired_system_polls');
const id = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';
await db.exec(`
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('test.sub')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT current_setting('test.role') $$;
  CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
  CREATE TABLE polls(id uuid, track text, status text, opens_at timestamptz, closes_at timestamptz);
  CREATE TABLE poll_votes(id int, poll_id uuid, choice text, fylke_code text);
  CREATE TABLE poll_vote_receipts(user_id uuid, poll_id uuid);
  CREATE TABLE norway_counties(code text, name text, sort_order int);
  INSERT INTO norway_counties VALUES ('01','A',1), ('02','B',2);
  INSERT INTO polls VALUES ('${id}', 'citizen', 'open', null, null);
  INSERT INTO poll_vote_receipts VALUES ('${id}', '${id}'), ('${other}', '${other}');
  ${old.slice(old.indexOf('CREATE OR REPLACE FUNCTION public.poll_allows'), old.indexOf('-- 3. Public'))}
`);
await db.exec(migration('20261230210000_poll_distribution_visibility'));
for (let n = 0; n <= 6; n++) {
  if (n) await db.exec(`INSERT INTO poll_votes VALUES (${n}, '${id}', 'ja', '01')`);
  for (const status of ['draft', 'open', 'closed', 'elapsed', 'future', 'system']) {
    await db.exec(`UPDATE polls SET status = '${['closed','draft'].includes(status) ? status : 'open'}',
      track = '${status === 'system' ? 'system' : 'citizen'}',
      opens_at = ${status === 'future' ? "now()+interval '1 day'" : 'null'},
      closes_at = ${status === 'elapsed' ? 'now()' : 'null'}`);
    for (const [role, sub] of [['anon', id], ['authenticated', other], ['authenticated', id], ['service_role', other]]) {
      await db.exec(`SET ROLE ${role}; SET test.role = '${role}'; SET test.sub = '${sub}'`);
      const {rows: [r]} = await db.query(`SELECT get_poll_totals('${id}') t,
        get_poll_totals_by_fylke('${id}', -1) f, get_poll_totals_by_fylke('${id}', 7) high`);
      await db.exec('RESET ROLE');
      const internal = role === 'service_role';
      const published = !['system','draft'].includes(status);
      const reveal = internal || (n >= 5 && (['closed','elapsed'].includes(status) ||
        (status === 'open' && role === 'authenticated' && sub === id)));
      assert.deepEqual(r.t, {ja: reveal ? n : 0, nei: 0, blank: 0, total: internal || published ? n : 0});
      if (!published && !internal) assert.deepEqual(r.f, []);
      else {
        assert.equal(r.f[0].total, n);
        assert.equal(r.f[0].sufficientData, reveal && n >= 5);
        assert.equal(r.f[0].ja, reveal && n >= 5 ? n : null);
        assert.equal(r.f[1].ja, null);
        assert.equal(r.high[0].ja, null);
      }
    }
  }
}
await db.close();
console.log('168 poll RPC cases passed');
