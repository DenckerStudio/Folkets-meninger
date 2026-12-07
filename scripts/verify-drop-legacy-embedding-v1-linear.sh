#!/usr/bin/env bash
# Lineær migrasjonskjede (som prod apply): fanger PL/pgSQL-syntaksfeil i 20261207120000 m.fl. før prod-like harness.
set -euo pipefail

DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

echo "=== Linear migration chain (supabase db reset) ==="
supabase db reset --yes

echo "=== Post-apply smoke: drop legacy embedding v1 ==="
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/drop_legacy_embedding_v1_post_apply.sql

echo "=== Linear drop v1 verify OK ==="