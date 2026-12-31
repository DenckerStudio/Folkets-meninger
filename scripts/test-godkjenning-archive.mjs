// Own the entire cluster lifecycle. Never accept a connection URL.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';

const dir = mkdtempSync(join(realpathSync(tmpdir()), 'fm-archive-'));
const data = join(dir, 'data');
const passwordFile = join(dir, 'password');
const password = randomBytes(32).toString('hex');
const port = randomInt(49152, 65536);
let started = false;
const pool = new pg.Pool({
  host: '127.0.0.1', port, user: 'postgres', database: 'postgres', password,
  ssl: false,
  async onConnect(client) {
    const { rows } = await client.query('SHOW data_directory');
    assert.equal(rows[0].data_directory, data);
  },
});
const sql = (query, args) => pool.query(query, args);
const migration = (name) => readFileSync(`supabase/migrations/${name}.sql`, 'utf8');
const id = '00000000-0000-4000-8000-000000000001';
try {
  writeFileSync(passwordFile, password + '\n', { mode: 0o600 });
  execFileSync('initdb', ['-D', data, '-U', 'postgres', '-A', 'scram-sha-256',
    '--pwfile', passwordFile, '--no-locale']);
  execFileSync('pg_ctl', ['-D', data, '-l', join(dir, 'postgres.log'), '-w',
    '-o', `-k '' -h 127.0.0.1 -p ${port}`, 'start']);
  started = true;
  await sql(`
    CREATE ROLE service_role BYPASSRLS;
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA extensions;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS 'SELECT false';
    CREATE TABLE publishing_some_drafts(id uuid PRIMARY KEY, workflow_status text, updated_at timestamptz);
    CREATE TABLE publishing_newsletter_drafts(LIKE publishing_some_drafts INCLUDING ALL);
    GRANT SELECT, UPDATE ON publishing_some_drafts, publishing_newsletter_drafts TO service_role;
    INSERT INTO publishing_some_drafts VALUES ('${id}', 'draft', '2026-01-01T00:00:00.123456Z');
    INSERT INTO publishing_newsletter_drafts SELECT * FROM publishing_some_drafts;
  `);
  await sql(migration('20261230203000_godkjenning_queue_archive'));
  await sql(migration('20261231200000_godkjenning_archive_atomic'));
  const change = (restore = false, type = 'some-utkast', key = id, at = null) =>
    sql('SELECT change_godkjenning_archive($1,$2,$3,$4,\'test\',null,false,null)', [type, key, restore, at]);
  const active = async () => (await sql('SELECT id FROM godkjenning_queue_archive WHERE restored_at IS NULL')).rowCount;
  await sql('SET ROLE authenticated');
  await assert.rejects(change(), { code: '42501' });
  await sql('RESET ROLE');
  await sql(`CREATE FUNCTION skip_write() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN NULL; END';
    CREATE TRIGGER skip BEFORE UPDATE ON publishing_some_drafts FOR EACH ROW EXECUTE FUNCTION skip_write()`);
  await sql('SET ROLE service_role');
  await assert.rejects(change(), { code: 'PT409' });
  assert.equal(await active(), 0);
  await sql('RESET ROLE; ALTER TABLE publishing_some_drafts DISABLE TRIGGER skip');
  await assert.rejects(change(false, 'some-utkast', id, '2026-01-01T00:00:00.123455Z'), { code: 'PT409' });
  await assert.rejects(change(false, 'some-utkast', id.replace(/1$/, '2')), { code: 'PT404' });
  await sql("ALTER TABLE publishing_some_drafts ADD CONSTRAINT fail_write CHECK (workflow_status <> 'arkivert')");
  await assert.rejects(change(), { code: '23514' });
  assert.equal(await active(), 0);
  await sql('ALTER TABLE publishing_some_drafts DROP CONSTRAINT fail_write');
  const pair = await Promise.allSettled([change(), change()]);
  assert.equal(pair.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(pair.find(r => r.status === 'rejected').reason.code, 'PT409');
  assert.equal(await active(), 1);
  await sql('ALTER TABLE publishing_some_drafts ENABLE TRIGGER skip');
  await assert.rejects(change(true), { code: 'PT409' });
  assert.equal(await active(), 1);
  await sql('ALTER TABLE publishing_some_drafts DISABLE TRIGGER skip');
  await assert.rejects(change(true, 'some-utkast', id, '2020-01-01Z'), { code: 'PT409' });
  await sql('SET ROLE service_role');
  await change(true);
  await sql('RESET ROLE');
  await assert.rejects(change(true), { code: 'PT404' });
  assert.equal((await sql("SELECT id FROM publishing_some_drafts WHERE workflow_status='til_godkjenning' AND queue_archived_at IS NULL")).rowCount, 1);
  await change(false, 'nyhetsbrev-utkast');
  await sql("UPDATE publishing_newsletter_drafts SET queue_archived_at = now() - interval '1 minute'");
  await change(true, 'nyhetsbrev-utkast');
  await change(false, 'oversettelse', 'sak:nn');
  await change(true, 'oversettelse', 'sak:nn');
  assert.equal(await active(), 0);
  console.log('Archive RPC OK');
} finally {
  try {
    await pool.end();
  } finally {
    if (started) execFileSync('pg_ctl', ['-D', data, '-w', 'stop']);
    rmSync(dir, { recursive: true, force: true });
  }
}
