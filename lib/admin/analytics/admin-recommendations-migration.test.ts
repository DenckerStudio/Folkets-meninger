import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261214100000_admin_recommendations.sql'),
  'utf-8',
);

function extractFunction(name: string): string {
  const re = new RegExp(
    `CREATE OR REPLACE FUNCTION public\\.${name}[\\s\\S]*?\\$function\\$;`,
    'i',
  );
  const m = migration.match(re);
  assert.ok(m, `missing function ${name}`);
  return m[0];
}

const storeFn = extractFunction('n8n_store_admin_recommendations');
assert.match(storeFn, /SET search_path = public, auth, pg_temp/i);
assert.match(storeFn, /ON CONFLICT \(run_date\) DO UPDATE/i);

const getFn = extractFunction('admin_get_latest_recommendations');
assert.match(getFn, /v_actor := public\.require_admin_user_id\(p_admin_user_id\)/);

assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(
  migration,
  /REVOKE ALL ON TABLE public\.admin_recommendation_runs FROM PUBLIC, anon, authenticated/i,
);

assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.n8n_store_admin_recommendations\(jsonb\) FROM PUBLIC, anon, authenticated/i,
);
assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.n8n_store_admin_recommendations\(jsonb\) TO service_role/i,
);

assert.match(
  migration,
  /REVOKE ALL ON FUNCTION public\.admin_get_latest_recommendations\(uuid\) FROM PUBLIC, anon, authenticated/i,
);
assert.match(
  migration,
  /GRANT EXECUTE ON FUNCTION public\.admin_get_latest_recommendations\(uuid\) TO service_role/i,
);

console.log('admin-recommendations-migration.test.ts: ok');