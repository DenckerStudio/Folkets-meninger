import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261207210000_admin_get_platform_metrics.sql'),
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

const adminGetPlatformMetrics = extractFunction('admin_get_platform_metrics');
assert.match(adminGetPlatformMetrics, /SET search_path TO public, auth, pg_temp/i);
assert.match(
  adminGetPlatformMetrics,
  /v_actor := public\.require_admin_user_id\(p_admin_user_id\)/,
);
assert.match(adminGetPlatformMetrics, /FROM auth\.users/);
assert.match(adminGetPlatformMetrics, /p_period_days NOT IN \(7, 30, 90\)/);

const signature = 'uuid, integer';
assert.match(migration, /FUNCTION public\.admin_get_platform_metrics/);
assert.match(
  migration,
  new RegExp(
    `REVOKE ALL ON FUNCTION public\\.admin_get_platform_metrics\\(${signature.replace(/,/g, ',\\s*')}\\) FROM PUBLIC, anon, authenticated`,
    'i',
  ),
);
assert.match(
  migration,
  new RegExp(
    `GRANT EXECUTE ON FUNCTION public\\.admin_get_platform_metrics\\(${signature.replace(/,/g, ',\\s*')}\\) TO service_role`,
    'i',
  ),
);
assert.doesNotMatch(
  migration,
  new RegExp(`GRANT EXECUTE ON FUNCTION public\\.admin_get_platform_metrics[\\s\\S]*TO authenticated`, 'i'),
);

console.log('platform-metrics-migration.test.ts: ok');