#!/usr/bin/env bash
# Prod-lignende verifisering: ingen 140000/160000, dropp drift-tabeller før 150000.
set -euo pipefail

if [[ -d /opt/cursor/artifacts ]]; then
  LOG="${LOG:-/opt/cursor/artifacts/db-security-prod-like.log}"
else
  LOG="${LOG:-/tmp/db-security-prod-like.log}"
fi
mkdir -p "$(dirname "$LOG")"
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54330/postgres}"
DEFAULTS_URL="${DEFAULTS_URL:-postgresql://supabase_admin:postgres@127.0.0.1:54330/postgres}"

exec > >(tee "$LOG") 2>&1

echo "=== Prod-like db-security test ==="
echo "DB_URL=$DB_URL"
echo "DEFAULTS_URL=$DEFAULTS_URL"

SKIP_MIGRATIONS=(
  '20261018140000_security_lockdown.sql'
  '20261018150000_security_lockdown_prod_safe.sql'
  '20261018160000_security_lockdown_n8n.sql'
)

# Prod half-migrated: through 20150000, 21120000 (content_feedback) applied; 120000–130000 security chain pending.
DEFER_MIGRATIONS=(
  '20261020120000_rpc_caller_user_binding.sql'
  '20261020120001_revoke_impersonation_rpc_execute.sql'
  '20261020120002_reapply_rpc_execute_lockdown.sql'
  '20261020130000_api_rate_limit.sql'
)

# Must run after 120000 so caller helpers are not overwritten by the older binding migration.
POST_DEFER_MIGRATIONS=(
  '20261021160000_defense_in_depth_rpc_authz.sql'
)

should_skip() {
  local base="$1"
  local s
  for s in "${SKIP_MIGRATIONS[@]}"; do
    if [[ "$base" == "$s" ]]; then
      return 0
    fi
  done
  return 1
}

should_defer() {
  local base="$1"
  local d
  for d in "${DEFER_MIGRATIONS[@]}" "${POST_DEFER_MIGRATIONS[@]}"; do
    if [[ "$base" == "$d" ]]; then
      return 0
    fi
  done
  # Requires both the 150000 policy grants and the deferred 20261027 poll columns.
  if [[ "$base" == 20261231120000_polls_public_columns.sql ]]; then
    return 0
  fi
  if [[ "$base" == 202610221* ]]; then
    return 0
  fi
  if [[ "$base" == 202610261* ]]; then
    return 0
  fi
  if [[ "$base" == 20261027* ]]; then
    return 0
  fi
  # embedding_v2 claim index + RPCs (after phase 4–5; mirrors 26110000 defer + phase 5b–5d)
  if [[ "$base" == 20261110120* ]]; then
    return 0
  fi
  if [[ "$base" == 20261111090000_n8n_claim_chunks_missing_v2_progress_guard.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261112120000_n8n_claim_chunks_missing_v2_issueless_fallback.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207140000_n8n_claim_chunks_missing_v2_fresh_priority.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207140100_document_chunks_v2_pending_fresh_idx_concurrent.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207150000_search_chunks_hybrid_perf.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207150100_document_chunks_embedding_v2_issue_hnsw_concurrent.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207190000_search_chunks_hybrid_lexical_cap.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207190100_document_chunks_issue_tsv_gin_concurrent.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207200000_search_chunks_hybrid_lexical_fast.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261111100000_grant_unaccent_execute.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261111110000* ]]; then
    return 0
  fi
  if [[ "$base" == 20261201120000_embedding_v2_read_paths.sql ]]; then
    return 0
  fi
  if [[ "$base" == 20261207120000_drop_legacy_embedding_v1.sql ]]; then
    return 0
  fi
  return 1
}

echo "Phase 1: migrations through 110001 (defer 120000+) ..."
for f in $(ls -1 supabase/migrations/*.sql | sort); do
  base=$(basename "$f")
  if should_skip "$base"; then
    echo "  -> SKIP $base"
    continue
  fi
  if should_defer "$base"; then
    echo "  -> DEFER $base"
    continue
  fi
  if [[ "$base" == '20261021120000_content_feedback.sql' ]]; then
    echo "  -> CI prep: pgvector i public (før content_feedback) ..."
    psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/tests/ci-ensure-pgvector-public.sql
  fi
  echo "  -> $base"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done

echo "Running site_feedback_inbox.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/site_feedback_inbox.sql

echo "Running ai_suggestions_drafts.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/ai_suggestions_drafts.sql

echo "Running admin_queue_rejections.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/admin_queue_rejections.sql

echo "Dropping prod-drift tables before 150000 ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
DROP TABLE IF EXISTS public.opinion_innspill_endorsements CASCADE;
DROP TABLE IF EXISTS public.opinion_innspill CASCADE;
DROP TABLE IF EXISTS public.site_feedback CASCADE;
DROP TABLE IF EXISTS public.blog_posts CASCADE;
SQL

echo "Applying 20261018150000_security_lockdown_prod_safe.sql (postgres) ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261018150000_security_lockdown_prod_safe.sql

echo "Prod hotfix REVOKEs (manual on prod) ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/hotfix/20261019_revoke_impersonation.sql

if [[ -f supabase/migrations/20261018160000_security_lockdown_n8n.sql ]]; then
  echo "Applying 20261018160000_security_lockdown_n8n.sql ..."
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261018160000_security_lockdown_n8n.sql
fi

if [[ -f supabase/migrations/20261020140000_n8n_rpc_anon_lockdown.sql ]]; then
  echo "Applying 20261020140000_n8n_rpc_anon_lockdown.sql ..."
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261020140000_n8n_rpc_anon_lockdown.sql
fi

echo "Prod drift seed (record_political_consent default) before 120000 ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/prod-half-migrated-120000-seed.sql

echo "Phase 2: deferred security migrations 120000–130000 ..."
for d in "${DEFER_MIGRATIONS[@]}"; do
  echo "  -> $d"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f "supabase/migrations/$d"
done

echo "Re-apply RPC lockdown (150000 re-grants authenticated EXECUTE on user-bound RPCs) ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261020120002_reapply_rpc_execute_lockdown.sql

echo "Phase 3: defense-in-depth RPC authz (after 120000 binding; must follow 20150000/21120000 from phase 1) ..."
for d in "${POST_DEFER_MIGRATIONS[@]}"; do
  echo "  -> $d"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f "supabase/migrations/$d"
done

echo "Phase 4: RAG search stack (20261022100000–096000; 09* = CONCURRENTLY, no BEGIN) ..."
echo "  (prod may ship pg_trgm/unaccent without CREATE EXTENSION — migrations install into extensions schema)"
for f in $(ls -1 supabase/migrations/202610221*.sql | sort); do
  echo "  -> $(basename "$f")"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done

echo "Phase 4b: v2-only read paths (20261201120000; needs document_chunks.embedding_v2) ..."
if [[ -f supabase/migrations/20261201120000_embedding_v2_read_paths.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261201120000_embedding_v2_read_paths.sql
fi

echo "Phase 5a: embedding v2 queue transactional (26110100–26110400, 27090000, 27100000) ..."
for f in $(ls -1 supabase/migrations/20261026110[1-4]*.sql supabase/migrations/20261027*.sql 2>/dev/null | sort); do
  echo "  -> $(basename "$f")"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done

echo "Phase 5b: embedding v2 pending partial index (26110000 CONCURRENTLY) ..."
if [[ -f supabase/migrations/20261026110000_document_chunks_v2_pending_issue_idx_concurrent.sql ]]; then
  export PGOPTIONS="${PGOPTIONS:--c lock_timeout=30s -c statement_timeout=0 -c maintenance_work_mem=256MB -c max_parallel_maintenance_workers=0}"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261026110000_document_chunks_v2_pending_issue_idx_concurrent.sql
  unset PGOPTIONS
fi

echo "Phase 5c: embedding v2 claim discovery index (6110120000 CONCURRENTLY) ..."
if [[ -f supabase/migrations/20261110120000_document_chunks_v2_pending_claim_idx_concurrent.sql ]]; then
  export PGOPTIONS="${PGOPTIONS:--c lock_timeout=30s -c statement_timeout=0 -c maintenance_work_mem=256MB -c max_parallel_maintenance_workers=0}"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261110120000_document_chunks_v2_pending_claim_idx_concurrent.sql
  unset PGOPTIONS
fi

echo "Phase 5d: embedding v2 claim single discovery (6110120100 transactional) ..."
if [[ -f supabase/migrations/20261110120100_n8n_claim_chunks_missing_v2_single_discovery.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261110120100_n8n_claim_chunks_missing_v2_single_discovery.sql
fi

echo "Phase 5e: embedding v2 claim progress guard (20261111090000 transactional) ..."
if [[ -f supabase/migrations/20261111090000_n8n_claim_chunks_missing_v2_progress_guard.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261111090000_n8n_claim_chunks_missing_v2_progress_guard.sql
fi

echo "Phase 5e2: embedding v2 claim issueless fallback (20261112120000 transactional) ..."
if [[ -f supabase/migrations/20261112120000_n8n_claim_chunks_missing_v2_issueless_fallback.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261112120000_n8n_claim_chunks_missing_v2_issueless_fallback.sql
fi

echo "Phase 5e3: embedding v2 claim fresh priority (20261207140000 transactional) ..."
if [[ -f supabase/migrations/20261207140000_n8n_claim_chunks_missing_v2_fresh_priority.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207140000_n8n_claim_chunks_missing_v2_fresh_priority.sql
fi

echo "Phase 5c3: embedding v2 pending fresh index (20261207140100 CONCURRENTLY) ..."
if [[ -f supabase/migrations/20261207140100_document_chunks_v2_pending_fresh_idx_concurrent.sql ]]; then
  export PGOPTIONS="${PGOPTIONS:--c lock_timeout=30s -c statement_timeout=0 -c maintenance_work_mem=256MB -c max_parallel_maintenance_workers=0}"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207140100_document_chunks_v2_pending_fresh_idx_concurrent.sql
  unset PGOPTIONS
fi

echo "Phase 5f: extensions.unaccent EXECUTE for service_role (20261111100000; needs RAG/fm_unaccent) ..."
if [[ -f supabase/migrations/20261111100000_grant_unaccent_execute.sql ]]; then
  psql "$DEFAULTS_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261111100000_grant_unaccent_execute.sql
fi

echo "Phase 5g: dev_task_proposals (20261111110000 transactional) ..."
if [[ -f supabase/migrations/20261111110000_dev_task_proposals.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261111110000_dev_task_proposals.sql
fi

echo "Phase 5h: drop legacy v1 embeddings (20261207120000; after deferred v2 stack + match_issue_document_chunks_v2) ..."
if [[ -f supabase/migrations/20261207120000_drop_legacy_embedding_v1.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207120000_drop_legacy_embedding_v1.sql
fi

echo "Phase 5i: hybrid search perf (20261207150000 transactional + 20261207150100 CONCURRENTLY) ..."
if [[ -f supabase/migrations/20261207150000_search_chunks_hybrid_perf.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207150000_search_chunks_hybrid_perf.sql
fi
if [[ -f supabase/migrations/20261207150100_document_chunks_embedding_v2_issue_hnsw_concurrent.sql ]]; then
  export PGOPTIONS="${PGOPTIONS:--c lock_timeout=30s -c statement_timeout=0 -c maintenance_work_mem=256MB -c max_parallel_maintenance_workers=0}"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207150100_document_chunks_embedding_v2_issue_hnsw_concurrent.sql
  unset PGOPTIONS
fi

echo "Phase 5j: hybrid lexical (20261207190000 + 20261207190100 CONCURRENTLY + 20261207200000) ..."
if [[ -f supabase/migrations/20261207190000_search_chunks_hybrid_lexical_cap.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207190000_search_chunks_hybrid_lexical_cap.sql
fi
if [[ -f supabase/migrations/20261207190100_document_chunks_issue_tsv_gin_concurrent.sql ]]; then
  export PGOPTIONS="${PGOPTIONS:--c lock_timeout=30s -c statement_timeout=0 -c maintenance_work_mem=256MB -c max_parallel_maintenance_workers=0}"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207190100_document_chunks_issue_tsv_gin_concurrent.sql
  unset PGOPTIONS
fi
if [[ -f supabase/migrations/20261207200000_search_chunks_hybrid_lexical_fast.sql ]]; then
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f supabase/migrations/20261207200000_search_chunks_hybrid_lexical_fast.sql
fi

echo "Running security-lockdown-defaults.sql (supabase_admin connection) ..."
psql "$DEFAULTS_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security-lockdown-defaults.sql

echo "Running action_capture_rpcs.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/action_capture_rpcs.sql

echo "Running action_capture_atomic.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/action_capture_atomic.sql

echo "Running n8n_upsert_issue_ai_summary.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/n8n_upsert_issue_ai_summary.sql

echo "Running research_briefs.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/research_briefs.sql

echo "Running research_topics.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/research_topics.sql

echo "Running reddit_signals_v2.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/reddit_signals_v2.sql

echo "Running content_feedback_rpcs.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/content_feedback_rpcs.sql

echo "Running issue_ai_summary_regeneration.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/issue_ai_summary_regeneration.sql

echo "Running embedding_v2_queue_rpcs.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/embedding_v2_queue_rpcs.sql

echo "Running embedding_backlog_health_explain.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/embedding_backlog_health_explain.sql

echo "Running search_chunks_hybrid_explain.sql (CI harness only) ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -v ci_harness=1 -f supabase/tests/search_chunks_hybrid_explain.sql

echo "Running embedding_v2_claim_leases.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/embedding_v2_claim_leases.sql

# The draft is never applied as a migration; only marker-delimited DDL is
# included in a synthetic regression transaction that rolls back.
echo "Running document_chunk_version_fence_review.sql (CI-only) ..."
fence_ddl="$(mktemp)"
sed -n '/^-- BEGIN REVIEW-ONLY DDL$/,/^-- END REVIEW-ONLY DDL$/p' docs/architecture/document-chunk-version-fence-draft.sql > "$fence_ddl"
if [[ ! -s "$fence_ddl" ]]; then
  rm -f "$fence_ddl"
  echo "Missing review-only document chunk fence"
  exit 1
fi
if ! psql "$DB_URL" -v ON_ERROR_STOP=1 -v review_ddl="$fence_ddl" -f supabase/tests/document_chunk_version_fence_review.sql; then
  rm -f "$fence_ddl"
  exit 1
fi
rm -f "$fence_ddl"

echo "Running embedding_v2_claim_fresh_priority.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/embedding_v2_claim_fresh_priority.sql

echo "Running n8n_backfill_db_pressure.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/n8n_backfill_db_pressure.sql

echo "Running n8n_list_v2_priority_issues_batch_tiers.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/n8n_list_v2_priority_issues_batch_tiers.sql

echo "Running system_poll_usable_embedding_gates.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/system_poll_usable_embedding_gates.sql

echo "Running admin_publish_stortinget_poll.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/admin_publish_stortinget_poll.sql

echo "Running unaccent_execute_grant.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/unaccent_execute_grant.sql

echo "Running dev_task_proposals.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/dev_task_proposals.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/admin_get_platform_metrics.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/admin_recommendations.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/ingest_pr_app_future.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/admin_changelog_manual_publish.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/admin_changelog_published_edit.sql

echo "Applying and checking poll column grants ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261231120000_polls_public_columns.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/polls_public_columns.sql

echo "Running security-guard.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security-guard.sql

echo "Running security-jwt-smoke.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security-jwt-smoke.sql

echo "Running rpc-caller-authz-runtime.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rpc-caller-authz-runtime.sql

echo "Running security-definer-caller-guard.sql ..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security-definer-caller-guard.sql

echo "=== Prod-like test OK ==="
