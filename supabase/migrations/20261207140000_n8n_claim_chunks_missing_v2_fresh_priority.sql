-- TRANSACTIONAL (BEGIN/COMMIT). Apply after 20261112120000 (safe before or after 20261207120000_drop_legacy_embedding_v1).
-- Reserve the first quarter of each claim batch (min 1) for chunks created in the last 48 hours,
-- before issue-tier backfill. Fixes prod stall where ~380k backlog starved new ingest chunks.
--
-- Coolify verify (after apply):
--   SET ROLE authenticator;
--   SET statement_timeout = '8s';
--   EXPLAIN (ANALYZE, BUFFERS)
--     SELECT * FROM n8n_claim_chunks_missing_v2('background', 16, 'diag', 60);

BEGIN;

CREATE OR REPLACE FUNCTION public.n8n_claim_chunks_missing_v2(
  p_lane text,
  p_limit int,
  p_worker text,
  p_lease_s int DEFAULT 300
)
RETURNS TABLE (
  id uuid,
  content text,
  chunk_index int,
  issue_id text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
  v_lane text := lower(nullif(btrim(p_lane), ''));
  v_worker text := nullif(btrim(p_worker), '');
  v_lease int := greatest(30, least(coalesce(p_lease_s, 300), 3600));
  v_lim int := greatest(1, least(coalesce(p_limit, 32), 256));
  v_need int;
  v_tier_sort int;
  v_fresh_cutoff timestamptz := now() - interval '48 hours';
  v_fresh_lim int;
BEGIN
  IF v_worker IS NULL THEN
    RAISE EXCEPTION 'p_worker required';
  END IF;
  IF v_lane IS NULL OR v_lane NOT IN ('fast', 'background') THEN
    RAISE EXCEPTION 'p_lane must be fast or background';
  END IF;

  CREATE TEMP TABLE IF NOT EXISTS _fm_v2_claim_picked (id uuid PRIMARY KEY) ON COMMIT DROP;
  TRUNCATE _fm_v2_claim_picked;

  CREATE TEMP TABLE IF NOT EXISTS _fm_v2_claim_issue_tiers (
    issue_id text PRIMARY KEY,
    tier int,
    sort_tier int NOT NULL
  ) ON COMMIT DROP;
  TRUNCATE _fm_v2_claim_issue_tiers;

  CREATE TEMP TABLE IF NOT EXISTS _fm_v2_claim_pending_issues (
    issue_id text PRIMARY KEY
  ) ON COMMIT DROP;
  TRUNCATE _fm_v2_claim_pending_issues;

  INSERT INTO _fm_v2_claim_pending_issues (issue_id)
  SELECT DISTINCT c.issue_id
  FROM public.document_chunks c
  WHERE c.issue_id IS NOT NULL
    AND c.embedding_v2 IS NULL
    AND c.embedding_v2_status = 'pending'
    AND c.embedding_v2_attempts < 3
    AND (
      c.embedding_v2_claimed_at IS NULL
      OR c.embedding_v2_claimed_at < now() - make_interval(secs => v_lease)
    );

  INSERT INTO _fm_v2_claim_issue_tiers (issue_id, tier, sort_tier)
  SELECT
    t.issue_id,
    t.tier,
    CASE WHEN v_lane = 'background' THEN coalesce(t.tier, 99) ELSE 0 END AS sort_tier
  FROM public.fm_embedding_v2_issue_tiers(
    (SELECT coalesce(array_agg(pi.issue_id ORDER BY pi.issue_id), ARRAY[]::text[])
     FROM _fm_v2_claim_pending_issues pi)
  ) t
  INNER JOIN _fm_v2_claim_pending_issues pi ON pi.issue_id = t.issue_id
  WHERE (
    v_lane = 'fast'
    AND t.tier = 0
  ) OR (
    v_lane = 'background'
    AND coalesce(t.tier, 99) <> 0
  );

  -- Fresh lane: newest pending chunks (48h) get at least ceil(25%) of each batch.
  v_fresh_lim := greatest(1, (v_lim + 3) / 4);

  INSERT INTO _fm_v2_claim_picked (id)
  SELECT picked.id
  FROM (
    SELECT c.id
    FROM public.document_chunks c
    LEFT JOIN _fm_v2_claim_issue_tiers sit ON sit.issue_id = c.issue_id
    WHERE c.embedding_v2 IS NULL
      AND c.embedding_v2_status = 'pending'
      AND c.embedding_v2_attempts < 3
      AND coalesce(btrim(c.content), '') <> ''
      AND c.created_at >= v_fresh_cutoff
      AND (
        c.embedding_v2_claimed_at IS NULL
        OR c.embedding_v2_claimed_at < now() - make_interval(secs => v_lease)
      )
      AND (
        (c.issue_id IS NOT NULL AND sit.issue_id IS NOT NULL)
        OR (v_lane = 'background' AND c.issue_id IS NULL)
      )
    ORDER BY c.created_at DESC, c.id ASC
    LIMIT v_fresh_lim
    FOR UPDATE OF c SKIP LOCKED
  ) picked;

  v_need := v_lim - (SELECT count(*)::int FROM _fm_v2_claim_picked);

  FOR v_tier_sort IN
    SELECT DISTINCT sit.sort_tier
    FROM _fm_v2_claim_issue_tiers sit
    ORDER BY 1
  LOOP
    IF v_need <= 0 THEN
      EXIT;
    END IF;

    INSERT INTO _fm_v2_claim_picked (id)
    SELECT picked.id
    FROM (
      SELECT c.id
      FROM _fm_v2_claim_issue_tiers sit
      INNER JOIN public.document_chunks c ON c.issue_id = sit.issue_id
      LEFT JOIN public.stortinget_issue_documents d
        ON d.issue_id = c.issue_id AND d.document_id = c.document_id
      WHERE sit.sort_tier = v_tier_sort
        AND c.embedding_v2 IS NULL
        AND c.embedding_v2_status = 'pending'
        AND c.embedding_v2_attempts < 3
        AND coalesce(btrim(c.content), '') <> ''
        AND (
          c.embedding_v2_claimed_at IS NULL
          OR c.embedding_v2_claimed_at < now() - make_interval(secs => v_lease)
        )
        AND NOT EXISTS (
          SELECT 1 FROM _fm_v2_claim_picked p WHERE p.id = c.id
        )
      ORDER BY
        (
          CASE
            WHEN coalesce(d.document_type, c.metadata->>'document_kind', '') ILIKE '%innstilling%' THEN 0
            WHEN coalesce(d.document_type, c.metadata->>'document_kind', '') ILIKE '%hoveddokument%' THEN 1
            WHEN coalesce(d.document_type, c.metadata->>'document_kind', '') ILIKE '%referat%' THEN 9
            ELSE 5
          END
        ) ASC,
        sit.issue_id ASC,
        c.chunk_index ASC,
        c.id ASC
      LIMIT v_need
      FOR UPDATE OF c SKIP LOCKED
    ) picked;

    v_need := v_lim - (SELECT count(*)::int FROM _fm_v2_claim_picked);
  END LOOP;

  -- Background: issue-løse chunks når batch fortsatt har ledige plasser.
  IF v_lane = 'background' AND v_need > 0 THEN
    INSERT INTO _fm_v2_claim_picked (id)
    SELECT picked.id
    FROM (
      SELECT c.id
      FROM public.document_chunks c
      WHERE c.issue_id IS NULL
        AND c.embedding_v2 IS NULL
        AND c.embedding_v2_status = 'pending'
        AND c.embedding_v2_attempts < 3
        AND coalesce(btrim(c.content), '') <> ''
        AND (
          c.embedding_v2_claimed_at IS NULL
          OR c.embedding_v2_claimed_at < now() - make_interval(secs => v_lease)
        )
        AND NOT EXISTS (
          SELECT 1 FROM _fm_v2_claim_picked p WHERE p.id = c.id
        )
      ORDER BY c.created_at ASC NULLS LAST, c.id ASC
      LIMIT v_need
      FOR UPDATE OF c SKIP LOCKED
    ) picked;
  END IF;

  RETURN QUERY
  WITH claimed AS (
    UPDATE public.document_chunks c
    SET
      embedding_v2_claimed_at = now(),
      embedding_v2_claimed_by = v_worker
    FROM _fm_v2_claim_picked p
    WHERE c.id = p.id
    RETURNING c.id, c.content, c.chunk_index, c.issue_id
  ),
  ranked AS (
    SELECT
      cl.id,
      cl.content,
      cl.chunk_index,
      cl.issue_id,
      sit.sort_tier,
      CASE
        WHEN coalesce(d.document_type, c.metadata->>'document_kind', '') ILIKE '%innstilling%' THEN 0
        WHEN coalesce(d.document_type, c.metadata->>'document_kind', '') ILIKE '%hoveddokument%' THEN 1
        WHEN coalesce(d.document_type, c.metadata->>'document_kind', '') ILIKE '%referat%' THEN 9
        ELSE 5
      END AS doc_rank,
      (c.created_at >= v_fresh_cutoff) AS is_fresh
    FROM claimed cl
    INNER JOIN public.document_chunks c ON c.id = cl.id
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = c.issue_id AND d.document_id = c.document_id
    LEFT JOIN _fm_v2_claim_issue_tiers sit ON sit.issue_id = cl.issue_id
  )
  SELECT r.id, r.content, r.chunk_index, r.issue_id
  FROM ranked r
  ORDER BY
    CASE WHEN r.is_fresh THEN 0 ELSE 1 END ASC,
    coalesce(r.sort_tier, 99) ASC,
    r.doc_rank ASC,
    r.issue_id ASC NULLS LAST,
    r.chunk_index ASC,
    r.id ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.n8n_claim_chunks_missing_v2(text, int, text, int) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.n8n_claim_chunks_missing_v2(text, int, text, int) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;