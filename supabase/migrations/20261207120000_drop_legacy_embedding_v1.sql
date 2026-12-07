-- Drop legacy nomic v1 embeddings (document_chunks.embedding + embedding_status).
-- v2 (bge-m3 / embedding_v2) is sole reader and writer after #369.
-- IRREVERSIBLE: drops 768-dim vectors and legacy RPCs.
-- Do NOT apply until Coolify Expert: backup + dry-run.

BEGIN;
SET LOCAL lock_timeout = '5s';


DROP FUNCTION IF EXISTS public.fm_chunk_has_usable_embedding(public.vector, text, public.vector, text);

CREATE OR REPLACE FUNCTION public.fm_chunk_has_usable_embedding(
  p_embedding_v2 public.vector,
  p_embedding_v2_status text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT p_embedding_v2 IS NOT NULL
    AND p_embedding_v2_status = 'ready';
$$;

REVOKE ALL ON FUNCTION public.fm_chunk_has_usable_embedding(public.vector, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fm_chunk_has_usable_embedding(public.vector, text)
  TO service_role;


CREATE OR REPLACE FUNCTION public.n8n_match_issue_document_chunks_v2(
  p_issue_id text,
  p_query_embedding text,
  p_match_count int DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  document_id text,
  chunk_index int,
  content text,
  similarity float
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT *
  FROM public.match_issue_document_chunks_v2(
    p_issue_id,
    p_query_embedding::vector(1024),
    p_match_count
  );
$$;

REVOKE ALL ON FUNCTION public.n8n_match_issue_document_chunks_v2(text, text, int)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_match_issue_document_chunks_v2(text, text, int)
  TO service_role;


COMMENT ON FUNCTION public.n8n_blocking_poll_id(text) IS
  'Eneste kilde til sannhet for «saken har blokkerende poll». Brukes av n8n_blocking_poll_for_issue, n8n_list_saks_without_blocking_poll, n8n_list_sak_for_system_poll og create_system_poll_draft.';

-- Prod hadde avvikende OUT-kolonner; ingen view/funksjon i repo-migrasjoner avhenger av denne RPC-en.
DROP FUNCTION IF EXISTS public.n8n_list_sak_for_system_poll(text);

CREATE FUNCTION public.n8n_list_sak_for_system_poll(p_issue_id text DEFAULT NULL)
RETURNS TABLE (
  issue_id text,
  issue_title text,
  issue_summary text,
  issue_category text,
  henvisning text,
  sak_kind text,
  komite text,
  first_seen_at timestamptz,
  last_updated_at timestamptz,
  detail_excerpt text,
  ai_hva text,
  ai_hvem text,
  ai_kostnad text,
  ai_narrative text,
  documents json,
  fallback_chunks json,
  existing_questions json,
  source_kind text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH target AS (
    SELECT i.id
    FROM public.stortinget_issues i
    WHERE i.status = 'pending'
      AND public.n8n_blocking_poll_id(i.id) IS NULL
      AND (
        EXISTS (
          SELECT 1
          FROM public.document_chunks dc
          WHERE dc.issue_id = i.id
            AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
        )
        OR EXISTS (
          SELECT 1
          FROM public.issue_ai_summaries s
          WHERE s.stortinget_issue_id = i.id
            AND length(trim(coalesce(s.hva, ''))) >= 40
        )
        OR EXISTS (
          SELECT 1
          FROM public.document_chunks dc
          WHERE dc.issue_id = i.id
            AND nullif(trim(dc.content), '') IS NOT NULL
        )
        OR length(trim(coalesce(i.summary, ''))) >= 80
      )
      AND (
        NULLIF(trim(coalesce(p_issue_id, '')), '') IS NULL
        OR i.id = NULLIF(trim(p_issue_id), '')
      )
    ORDER BY i.last_updated_at DESC NULLS LAST, i.first_seen_at ASC
    LIMIT 1
  )
  SELECT
    i.id AS issue_id,
    i.title AS issue_title,
    COALESCE(i.summary, '') AS issue_summary,
    COALESCE(i.category, '') AS issue_category,
    COALESCE(i.henvisning, '') AS henvisning,
    COALESCE(i.sak_kind, '') AS sak_kind,
    COALESCE(nullif(trim(i.detail_json->'komite'->>'navn'), ''), '') AS komite,
    i.first_seen_at,
    i.last_updated_at,
    left(
      COALESCE(
        nullif(trim(i.detail_json->>'innstillingstekst'), ''),
        nullif(trim(i.detail_json->>'vedtakstekst'), ''),
        i.summary,
        ''
      ),
      2400
    ) AS detail_excerpt,
    s.hva AS ai_hva,
    s.hvem AS ai_hvem,
    s.kostnad AS ai_kostnad,
    s.narrative AS ai_narrative,
    (
      SELECT COALESCE(
        json_agg(
          json_build_object(
            'document_id', d.document_id,
            'title', d.title,
            'document_type', d.document_type,
            'source_url', d.source_url,
            'text_excerpt', left(coalesce(d.text_excerpt, ''), 800)
          )
          ORDER BY d.fetched_at DESC
        ),
        '[]'::json
      )
      FROM (
        SELECT document_id, title, document_type, source_url, text_excerpt, fetched_at
        FROM public.stortinget_issue_documents
        WHERE issue_id = i.id
        ORDER BY fetched_at DESC
        LIMIT 6
      ) d
    ) AS documents,
    (
      SELECT COALESCE(
        json_agg(
          json_build_object(
            'document_id', c.document_id,
            'chunk_index', c.chunk_index,
            'content', left(c.content, 1400)
          )
          ORDER BY c.document_id, c.chunk_index
        ),
        '[]'::json
      )
      FROM (
        SELECT document_id, chunk_index, content
        FROM public.document_chunks
        WHERE issue_id = i.id
          AND nullif(trim(content), '') IS NOT NULL
        ORDER BY document_id, chunk_index
        LIMIT 8
      ) c
    ) AS fallback_chunks,
    (
      SELECT COALESCE(
        json_agg(DISTINCT lower(trim(title))) FILTER (
          WHERE title IS NOT NULL AND trim(title) <> ''
        ),
        '[]'::json
      )
      FROM public.polls
      WHERE trim(title) <> '' AND status IN ('open', 'draft', 'closed')
    ) AS existing_questions,
    CASE
      WHEN EXISTS (
        SELECT 1
        FROM public.document_chunks dc
        WHERE dc.issue_id = i.id
          AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      ) THEN 'rag'
      WHEN length(trim(coalesce(s.hva, ''))) >= 40 THEN 'ai_summary'
      ELSE 'metadata'
    END AS source_kind
  FROM target t
  JOIN public.stortinget_issues i ON i.id = t.id
  LEFT JOIN public.issue_ai_summaries s ON s.stortinget_issue_id = i.id;
$$;

CREATE OR REPLACE FUNCTION public.get_sak_poll_coverage()
RETURNS TABLE (
  pending_issues bigint,
  pending_with_rag bigint,
  pending_with_poll bigint,
  sak_candidates bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COUNT(*) FILTER (WHERE i.status = 'pending') AS pending_issues,
    COUNT(*) FILTER (
      WHERE i.status = 'pending'
        AND EXISTS (
          SELECT 1
          FROM public.document_chunks dc
          WHERE dc.issue_id = i.id
            AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
        )
    ) AS pending_with_rag,
    COUNT(*) FILTER (
      WHERE i.status = 'pending'
        AND public.n8n_blocking_poll_id(i.id) IS NOT NULL
    ) AS pending_with_poll,
    COUNT(*) FILTER (
      WHERE i.status = 'pending'
        AND public.n8n_blocking_poll_id(i.id) IS NULL
        AND (
          EXISTS (
            SELECT 1
            FROM public.document_chunks dc
            WHERE dc.issue_id = i.id
              AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
          )
          OR EXISTS (
            SELECT 1
            FROM public.issue_ai_summaries s
            WHERE s.stortinget_issue_id = i.id
              AND length(trim(coalesce(s.hva, ''))) >= 40
          )
          OR length(trim(coalesce(i.summary, ''))) >= 80
        )
    ) AS sak_candidates
  FROM public.stortinget_issues i;
$$;

CREATE OR REPLACE FUNCTION public.get_sak_poll_candidates(p_limit int DEFAULT 25)
RETURNS TABLE (
  issue_id text,
  title text,
  summary text,
  last_updated_at timestamptz,
  rag_chunk_count bigint,
  has_ai_summary boolean,
  source_kind text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    i.id AS issue_id,
    i.title,
    i.summary,
    i.last_updated_at,
    (
      SELECT count(*)::bigint
      FROM public.document_chunks dc
      WHERE dc.issue_id = i.id
        AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
    ) AS rag_chunk_count,
    EXISTS (
      SELECT 1
      FROM public.issue_ai_summaries s
      WHERE s.stortinget_issue_id = i.id
        AND length(trim(coalesce(s.hva, ''))) >= 40
    ) AS has_ai_summary,
    CASE
      WHEN EXISTS (
        SELECT 1
        FROM public.document_chunks dc
        WHERE dc.issue_id = i.id
          AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      ) THEN 'rag'
      WHEN EXISTS (
        SELECT 1
        FROM public.issue_ai_summaries s
        WHERE s.stortinget_issue_id = i.id
          AND length(trim(coalesce(s.hva, ''))) >= 40
      ) THEN 'ai_summary'
      ELSE 'metadata'
    END AS source_kind
  FROM public.stortinget_issues i
  WHERE i.status = 'pending'
    AND public.n8n_blocking_poll_id(i.id) IS NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.document_chunks dc
        WHERE dc.issue_id = i.id
          AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      )
      OR EXISTS (
        SELECT 1
        FROM public.issue_ai_summaries s
        WHERE s.stortinget_issue_id = i.id
          AND length(trim(coalesce(s.hva, ''))) >= 40
      )
      OR length(trim(coalesce(i.summary, ''))) >= 80
    )
  ORDER BY i.last_updated_at DESC NULLS LAST, i.first_seen_at ASC
  LIMIT greatest(1, least(coalesce(p_limit, 25), 50));
$$;

CREATE OR REPLACE FUNCTION public.n8n_list_saks_without_blocking_poll(p_limit int DEFAULT 40, p_issue_id text DEFAULT NULL)
RETURNS TABLE (issue_id text, title text, summary text, category text, first_seen_at timestamptz, last_updated_at timestamptz, detail_json jsonb, documents json, ready_chunk_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH candidates AS MATERIALIZED (
    SELECT i.*
    FROM public.stortinget_issues i
    WHERE EXISTS (
        SELECT 1
        FROM public.document_chunks dc
        WHERE dc.issue_id = i.id
          AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      )
      AND (NULLIF(trim(coalesce(p_issue_id, '')), '') IS NULL OR i.id = NULLIF(trim(p_issue_id), ''))
  )
  SELECT i.id, i.title, i.summary, i.category, i.first_seen_at, i.last_updated_at, i.detail_json,
    (SELECT COALESCE(json_agg(json_build_object('document_id', d.document_id, 'title', d.title, 'document_type', d.document_type, 'source_url', d.source_url, 'fetched_at', d.fetched_at) ORDER BY d.fetched_at DESC), '[]'::json) FROM (SELECT document_id, title, document_type, source_url, fetched_at FROM public.stortinget_issue_documents WHERE issue_id = i.id ORDER BY fetched_at DESC LIMIT 6) d),
    (
      SELECT dc.id
      FROM public.document_chunks dc
      WHERE dc.issue_id = i.id
        AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      LIMIT 1
    )
  FROM candidates i
  WHERE public.n8n_blocking_poll_id(i.id) IS NULL
  ORDER BY i.last_updated_at DESC NULLS LAST, i.first_seen_at ASC
  LIMIT greatest(1, least(coalesce(p_limit, 40), 50));
$$;

REVOKE ALL ON FUNCTION public.n8n_list_sak_for_system_poll(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_sak_poll_coverage() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_sak_poll_candidates(int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.n8n_list_saks_without_blocking_poll(int, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.n8n_list_sak_for_system_poll(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_sak_poll_coverage() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_sak_poll_candidates(int) TO service_role;
GRANT EXECUTE ON FUNCTION public.n8n_list_saks_without_blocking_poll(int, text) TO service_role;

CREATE OR REPLACE FUNCTION public.n8n_finalize_document_storage(
  p_issue_id text,
  p_document_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.stortinget_issue_documents d
  SET
    chunks_status = CASE
      WHEN EXISTS (
        SELECT 1
        FROM public.document_chunks c
        WHERE c.issue_id = d.issue_id
          AND c.document_id = d.document_id
          AND c.embedding_v2 IS NULL
          AND c.embedding_v2_status = 'pending'
      ) THEN 'pending'
      WHEN EXISTS (
        SELECT 1
        FROM public.document_chunks c
        WHERE c.issue_id = d.issue_id
          AND c.document_id = d.document_id
          AND public.fm_chunk_has_usable_embedding(c.embedding_v2, c.embedding_v2_status)
      ) THEN 'ready'
      ELSE d.chunks_status
    END,
    content_full_text = NULL,
    content_html = NULL
  WHERE d.issue_id = p_issue_id
    AND d.document_id = p_document_id;

  RETURN jsonb_build_object(
    'ok', true,
    'issue_id', p_issue_id,
    'document_id', p_document_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reclaim_document_body_storage()
RETURNS TABLE (
  cleared_html bigint,
  cleared_full_text bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  html_count bigint;
  text_count bigint;
BEGIN
  UPDATE public.stortinget_issue_documents
  SET content_html = NULL
  WHERE content_html IS NOT NULL;
  GET DIAGNOSTICS html_count = ROW_COUNT;

  UPDATE public.stortinget_issue_documents d
  SET content_full_text = NULL
  WHERE d.content_full_text IS NOT NULL
    AND (
      d.chunks_status = 'ready'
      OR EXISTS (
        SELECT 1
        FROM public.document_chunks c
        WHERE c.issue_id = d.issue_id
          AND c.document_id = d.document_id
          AND public.fm_chunk_has_usable_embedding(c.embedding_v2, c.embedding_v2_status)
      )
    );
  GET DIAGNOSTICS text_count = ROW_COUNT;

  RETURN QUERY SELECT html_count, text_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.n8n_list_issues_missing_ai_summary(p_limit int DEFAULT 1)
RETURNS TABLE (
  id text,
  title text,
  summary text,
  henvisning text,
  last_synced_at timestamptz,
  detail_json jsonb,
  ai_summary_source_context text,
  documents json,
  document_chunks json
)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit int := greatest(1, least(coalesce(p_limit, 1), 50));
BEGIN
  RETURN QUERY
  WITH candidates AS (
    SELECT
      i.id AS issue_id,
      CASE
        WHEN s.stortinget_issue_id IS NULL THEN 0
        WHEN s.regeneration_requested_at IS NOT NULL THEN 1
        ELSE 2
      END AS tier
    FROM public.stortinget_issues i
    LEFT JOIN public.issue_ai_summaries s ON s.stortinget_issue_id = i.id
    WHERE (
      s.stortinget_issue_id IS NULL
      AND coalesce(i.ai_summary_generation_attempts, 0) < 5
      AND (
        i.ai_summary_last_attempt_at IS NULL
        OR i.ai_summary_last_attempt_at < now() - interval '15 minutes'
      )
    )
    OR (
      s.regeneration_requested_at IS NOT NULL
      AND coalesce(s.regeneration_attempts, 0) < 5
      AND (
        s.regeneration_last_attempt_at IS NULL
        OR s.regeneration_last_attempt_at < now() - interval '15 minutes'
      )
    )
    OR (
      s.stortinget_issue_id IS NOT NULL
      AND s.regeneration_requested_at IS NULL
      AND length(trim(coalesce(s.hva, ''))) < 180
      AND s.updated_at < now() - interval '12 hours'
      AND EXISTS (
        SELECT 1
        FROM public.document_chunks dc
        WHERE dc.issue_id = i.id
          AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      )
      AND coalesce(i.ai_summary_generation_attempts, 0) < 5
      AND (
        i.ai_summary_last_attempt_at IS NULL
        OR i.ai_summary_last_attempt_at < now() - interval '15 minutes'
      )
    )
    ORDER BY
      CASE
        WHEN s.stortinget_issue_id IS NULL THEN 0
        WHEN s.regeneration_requested_at IS NOT NULL THEN 1
        ELSE 2
      END,
      s.regeneration_requested_at ASC NULLS LAST,
      i.last_synced_at DESC NULLS LAST
    FOR UPDATE OF i SKIP LOCKED
    LIMIT v_limit
  ),
  claim_issue AS (
    UPDATE public.stortinget_issues i
    SET
      ai_summary_generation_attempts = i.ai_summary_generation_attempts + 1,
      ai_summary_last_attempt_at = now()
    FROM candidates c
    WHERE i.id = c.issue_id
      AND c.tier IN (0, 2)
      AND coalesce(i.ai_summary_generation_attempts, 0) < 5
      AND (
        i.ai_summary_last_attempt_at IS NULL
        OR i.ai_summary_last_attempt_at < now() - interval '15 minutes'
      )
    RETURNING i.id
  ),
  claim_regen AS (
    UPDATE public.issue_ai_summaries s
    SET
      regeneration_attempts = coalesce(s.regeneration_attempts, 0) + 1,
      regeneration_last_attempt_at = now()
    FROM candidates c
    WHERE s.stortinget_issue_id = c.issue_id
      AND c.tier = 1
      AND s.regeneration_requested_at IS NOT NULL
      AND coalesce(s.regeneration_attempts, 0) < 5
      AND (
        s.regeneration_last_attempt_at IS NULL
        OR s.regeneration_last_attempt_at < now() - interval '15 minutes'
      )
    RETURNING s.stortinget_issue_id AS id
  ),
  claimed AS (
    SELECT claim_issue.id AS issue_id FROM claim_issue
    UNION ALL
    SELECT claim_regen.id AS issue_id FROM claim_regen
  )
  SELECT
    ctx.id,
    ctx.title,
    ctx.summary,
    ctx.henvisning,
    ctx.last_synced_at,
    ctx.detail_json,
    ctx.ai_summary_source_context,
    ctx.documents,
    ctx.document_chunks
  FROM claimed cl
  JOIN LATERAL public.n8n_get_issue_ai_summary_context(cl.issue_id) ctx ON true;
END;
$$;

CREATE OR REPLACE FUNCTION public.n8n_pipeline_health()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH queue AS (
    SELECT
      i.id AS issue_id,
      CASE
        WHEN s.stortinget_issue_id IS NULL THEN 0
        WHEN s.regeneration_requested_at IS NOT NULL THEN 1
        ELSE 2
      END AS tier,
      s.regeneration_requested_at,
      i.last_synced_at
    FROM public.stortinget_issues i
    LEFT JOIN public.issue_ai_summaries s ON s.stortinget_issue_id = i.id
    WHERE (
      s.stortinget_issue_id IS NULL
      AND coalesce(i.ai_summary_generation_attempts, 0) < 5
      AND (
        i.ai_summary_last_attempt_at IS NULL
        OR i.ai_summary_last_attempt_at < now() - interval '15 minutes'
      )
    )
    OR (
      s.regeneration_requested_at IS NOT NULL
      AND coalesce(s.regeneration_attempts, 0) < 5
      AND (
        s.regeneration_last_attempt_at IS NULL
        OR s.regeneration_last_attempt_at < now() - interval '15 minutes'
      )
    )
    OR (
      s.stortinget_issue_id IS NOT NULL
      AND s.regeneration_requested_at IS NULL
      AND length(trim(coalesce(s.hva, ''))) < 180
      AND s.updated_at < now() - interval '12 hours'
      AND EXISTS (
        SELECT 1
        FROM public.document_chunks dc
        WHERE dc.issue_id = i.id
          AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
      )
      AND coalesce(i.ai_summary_generation_attempts, 0) < 5
      AND (
        i.ai_summary_last_attempt_at IS NULL
        OR i.ai_summary_last_attempt_at < now() - interval '15 minutes'
      )
    )
  ),
  ordered AS (
    SELECT issue_id
    FROM queue
    ORDER BY
      tier,
      regeneration_requested_at ASC NULLS LAST,
      last_synced_at DESC NULLS LAST
  )
  SELECT jsonb_build_object(
    'pending_chunks', (
      SELECT count(*)::int
      FROM public.document_chunks
      WHERE embedding_v2 IS NULL
        AND embedding_v2_status = 'pending'
    ),
    'missing_summaries', (
      SELECT count(*)::int
      FROM public.stortinget_issues i
      LEFT JOIN public.issue_ai_summaries s ON s.stortinget_issue_id = i.id
      WHERE s.stortinget_issue_id IS NULL
    ),
    'thin_summaries', (
      SELECT count(*)::int
      FROM public.issue_ai_summaries s
      WHERE length(trim(coalesce(s.hva, ''))) < 180
        AND EXISTS (
          SELECT 1
          FROM public.document_chunks dc
          WHERE dc.issue_id = s.stortinget_issue_id
            AND public.fm_chunk_has_usable_embedding(dc.embedding_v2, dc.embedding_v2_status)
        )
    ),
    'draft_polls', (
      SELECT count(*)::int
      FROM public.polls
      WHERE track = 'system'
        AND status = 'draft'
    ),
    'recent_ops_events', (
      SELECT count(*)::int
      FROM public.n8n_ops_events
      WHERE created_at > now() - interval '24 hours'
    ),
    'summary_queue_depth', (SELECT count(*)::int FROM queue),
    'first_summary_queue_issue_id', (SELECT issue_id FROM ordered LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.fm_estimate_pending_chunk_count(
  p_legacy boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cap constant int := 10001;
  v_exact int;
  v_estimate int;
  v_live bigint;
BEGIN
  IF coalesce(p_legacy, false) THEN
    RETURN jsonb_build_object('value', 0, 'is_estimate', false);
  END IF;

  SELECT count(*)::int
  INTO v_exact
  FROM (
    SELECT 1
    FROM public.document_chunks c
    WHERE c.embedding_v2 IS NULL
      AND c.embedding_v2_status = 'pending'
    LIMIT v_cap
  ) s;

  IF v_exact < v_cap THEN
    RETURN jsonb_build_object('value', v_exact, 'is_estimate', false);
  END IF;

  SELECT c.reltuples::bigint
  INTO v_live
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'document_chunks';

  v_estimate := greatest(v_exact, coalesce(v_live, v_exact)::int);
  RETURN jsonb_build_object('value', v_estimate, 'is_estimate', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.n8n_embedding_backlog_health()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pending_v2 jsonb;
  v_pending_legacy jsonb;
  v_tier0_pending int := 0;
  v_oldest_age int := 0;
  v_active_issues int := 0;
  v_failed int;
BEGIN
  v_pending_v2 := public.fm_estimate_pending_chunk_count(false);
  v_pending_legacy := jsonb_build_object('value', 0, 'is_estimate', false);

  WITH tier0_candidates AS (
    SELECT i.id AS issue_id
    FROM public.stortinget_issues i
    WHERE (
      coalesce(i.ferdigbehandlet, false) IS NOT TRUE
      AND greatest(
        coalesce(i.last_synced_at, '-infinity'::timestamptz),
        coalesce(i.last_updated_at, '-infinity'::timestamptz)
      ) > now() - interval '14 days'
    )
    OR EXISTS (
      SELECT 1
      FROM public.polls p
      WHERE p.stortinget_issue_id = i.id
        AND p.track = 'system'
        AND p.status = 'open'
    )
    OR EXISTS (
      SELECT 1
      FROM public.stortinget_hearings h
      WHERE i.id = ANY (h.related_issue_ids)
        AND (
          h.innspillsfrist IS NOT NULL AND h.innspillsfrist >= now()
          OR h.start_dato IS NOT NULL AND h.start_dato >= now() - interval '7 days'
        )
    )
  ),
  tier0_chunks AS (
    SELECT c.issue_id, c.created_at
    FROM tier0_candidates t
    INNER JOIN public.document_chunks c ON c.issue_id = t.issue_id
      AND c.embedding_v2 IS NULL
      AND c.embedding_v2_status = 'pending'
  )
  SELECT
    count(*)::int,
    coalesce(
      greatest(0, floor(extract(epoch FROM (now() - min(tc.created_at)))))::int,
      0
    ),
    count(DISTINCT tc.issue_id)::int
  INTO v_tier0_pending, v_oldest_age, v_active_issues
  FROM tier0_chunks tc;

  SELECT count(*)::int
  INTO v_failed
  FROM public.document_chunks c
  WHERE c.embedding_v2_status = 'failed';

  RETURN jsonb_build_object(
    'pending_v2_total', (v_pending_v2->>'value')::int,
    'pending_v2_total_is_estimate', coalesce((v_pending_v2->>'is_estimate')::boolean, false),
    'pending_legacy_total', (v_pending_legacy->>'value')::int,
    'pending_legacy_total_is_estimate', coalesce((v_pending_legacy->>'is_estimate')::boolean, false),
    'pending_v2_active', coalesce(v_tier0_pending, 0),
    'oldest_pending_active_age_s', coalesce(v_oldest_age, 0),
    'active_issues_pending', coalesce(v_active_issues, 0),
    'failed_v2', coalesce(v_failed, 0)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_get_embedding_coverage(p_admin_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_v2_ready int := 0;
  v_v2_pending int := 0;
  v_v2_failed int := 0;
  v_v2_missing int := 0;
  v_models jsonb;
  v_total_issues int := 0;
  v_issues_with_chunks int := 0;
  v_last_v2_at timestamptz;
  v_backlog jsonb;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);

  SELECT
    count(*) FILTER (WHERE embedding_v2 IS NOT NULL)::int,
    count(*) FILTER (WHERE embedding_v2 IS NULL AND embedding_v2_status = 'pending')::int,
    count(*) FILTER (WHERE embedding_v2_status = 'failed')::int,
    count(*) FILTER (WHERE embedding_v2 IS NULL)::int
  INTO v_v2_ready, v_v2_pending, v_v2_failed, v_v2_missing
  FROM public.document_chunks;

  SELECT coalesce(
    jsonb_agg(row_to_json(m)::jsonb ORDER BY m.chunk_count DESC),
    '[]'::jsonb
  )
  INTO v_models
  FROM (
    SELECT
      coalesce(nullif(btrim(embedding_v2_model), ''), 'ukjent') AS model_tag,
      count(*)::int AS chunk_count
    FROM public.document_chunks
    WHERE embedding_v2 IS NOT NULL
    GROUP BY coalesce(nullif(btrim(embedding_v2_model), ''), 'ukjent')
  ) m;

  SELECT count(*)::int INTO v_total_issues FROM public.stortinget_issues;

  SELECT count(DISTINCT issue_id)::int
  INTO v_issues_with_chunks
  FROM public.document_chunks
  WHERE issue_id IS NOT NULL;

  SELECT max(embedding_v2_at) INTO v_last_v2_at FROM public.document_chunks;

  v_backlog := public.n8n_embedding_backlog_health();

  RETURN jsonb_build_object(
    'generatedAt', now(),
    'v2', jsonb_build_object(
      'dimension', 1024,
      'ready', v_v2_ready,
      'pending', v_v2_pending,
      'failed', v_v2_failed,
      'missingVector', v_v2_missing,
      'models', v_models,
      'lastRunAt', v_last_v2_at
    ),
    'issues', jsonb_build_object(
      'total', v_total_issues,
      'withChunks', v_issues_with_chunks,
      'withoutChunks', greatest(v_total_issues - v_issues_with_chunks, 0),
      'shareWithoutChunks', CASE
        WHEN v_total_issues > 0 THEN round((greatest(v_total_issues - v_issues_with_chunks, 0)::numeric / v_total_issues::numeric), 4)
        ELSE 0
      END
    ),
    'backlogHealth', v_backlog
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_get_kilde_overview(p_admin_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, auth, pg_temp
AS $function$
DECLARE
  v_actor uuid;
  v_rag jsonb;
  v_capture jsonb;
  v_last_chunk timestamptz;
  v_last_issue_doc timestamptz;
  v_last_hearing_doc timestamptz;
BEGIN
  v_actor := public.require_admin_user_id(p_admin_user_id);

  SELECT max(dc.created_at)
  INTO v_last_chunk
  FROM public.document_chunks dc;

  SELECT max(d.fetched_at)
  INTO v_last_issue_doc
  FROM public.stortinget_issue_documents d;

  SELECT max(hd.updated_at)
  INTO v_last_hearing_doc
  FROM public.hearing_documents hd;

  WITH chunk_rows AS (
    SELECT
      dc.created_at,
      CASE
        WHEN dc.hearing_document_id IS NOT NULL THEN 'høring'
        ELSE coalesce(
          nullif(btrim(d.document_type), ''),
          nullif(btrim(dc.metadata->>'document_kind'), ''),
          'ukjent'
        )
      END AS source_type,
      CASE
        WHEN dc.hearing_document_id IS NOT NULL THEN 'høring'
        ELSE 'stortinget_sak'
      END AS corpus,
      dc.issue_id,
      dc.document_id,
      dc.hearing_document_id
    FROM public.document_chunks dc
    LEFT JOIN public.stortinget_issue_documents d
      ON d.issue_id = dc.issue_id
      AND d.document_id = dc.document_id
  ),
  grouped AS (
    SELECT
      cr.source_type,
      cr.corpus,
      count(*)::int AS chunk_count,
      count(DISTINCT CASE
        WHEN cr.hearing_document_id IS NOT NULL THEN cr.hearing_document_id::text
        ELSE cr.issue_id || ':' || cr.document_id
      END)::int AS document_count,
      count(*) FILTER (WHERE cr.created_at >= now() - interval '7 days')::int AS chunks_7d,
      count(*) FILTER (WHERE cr.created_at >= now() - interval '30 days')::int AS chunks_30d,
      count(*) FILTER (WHERE cr.created_at >= now() - interval '90 days')::int AS chunks_90d,
      max(cr.created_at) AS last_chunk_at
    FROM chunk_rows cr
    GROUP BY cr.source_type, cr.corpus
  )
  SELECT coalesce(jsonb_agg(row_to_json(g)::jsonb ORDER BY g.chunk_count DESC), '[]'::jsonb)
  INTO v_rag
  FROM grouped g;

  SELECT coalesce(
    jsonb_agg(row_to_json(s)::jsonb ORDER BY s.source_count DESC),
    '[]'::jsonb
  )
  INTO v_capture
  FROM (
    SELECT
      coalesce(nullif(btrim(src.source_type), ''), 'ukjent') AS source_type,
      count(*)::int AS source_count,
      count(*) FILTER (WHERE src.fetched_at >= now() - interval '7 days')::int AS sources_7d,
      count(*) FILTER (WHERE src.fetched_at >= now() - interval '30 days')::int AS sources_30d,
      count(*) FILTER (WHERE src.fetched_at >= now() - interval '90 days')::int AS sources_90d,
      max(src.fetched_at) AS last_fetched_at
    FROM public.action_sources src
    GROUP BY coalesce(nullif(btrim(src.source_type), ''), 'ukjent')
  ) s;

  RETURN jsonb_build_object(
    'generatedAt', now(),
    'lastChunkAt', v_last_chunk,
    'lastIssueDocumentFetchAt', v_last_issue_doc,
    'lastHearingDocumentUpdateAt', v_last_hearing_doc,
    'ragBySourceType', v_rag,
    'captureBySourceType', v_capture
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.n8n_replace_hearing_document_chunks(
  p_hearing_document_id uuid,
  p_hearing_id text,
  p_document_id text,
  p_chunks jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count int;
BEGIN
  IF p_hearing_document_id IS NULL OR btrim(coalesce(p_hearing_id, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_ids');
  END IF;

  DELETE FROM public.document_chunks
  WHERE hearing_document_id = p_hearing_document_id;

  INSERT INTO public.document_chunks (
    issue_id,
    hearing_id,
    hearing_document_id,
    document_id,
    chunk_index,
    content,
    embedding_v2_status,
    metadata
  )
  SELECT
    NULL::text,
    p_hearing_id,
    p_hearing_document_id,
    p_document_id,
    (elem->>'chunk_index')::int,
    elem->>'content',
    'pending',
    coalesce(elem->'metadata', '{}'::jsonb)
  FROM jsonb_array_elements(coalesce(p_chunks, '[]'::jsonb)) AS elem;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.hearing_documents
  SET status = 'chunked', updated_at = now()
  WHERE id = p_hearing_document_id;

  RETURN jsonb_build_object('ok', true, 'count', v_count, 'id', p_hearing_document_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.n8n_list_pending_hearing_document_chunks(p_limit int DEFAULT 8)
RETURNS TABLE (
  id uuid,
  hearing_id text,
  hearing_document_id uuid,
  document_id text,
  chunk_index int,
  content text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    c.id,
    c.hearing_id,
    c.hearing_document_id,
    c.document_id,
    c.chunk_index,
    c.content
  FROM public.document_chunks c
  WHERE c.hearing_document_id IS NOT NULL
    AND c.embedding_v2_status = 'pending'
  ORDER BY c.created_at ASC
  LIMIT GREATEST(coalesce(p_limit, 8), 1);
$$;

CREATE OR REPLACE FUNCTION public.n8n_upsert_docling_document(
  p_target text,
  p_doc jsonb,
  p_chunks jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_target text := lower(btrim(coalesce(p_target, '')));
  v_issue_id text := nullif(btrim(coalesce(p_doc->>'issue_id', '')), '');
  v_document_id text := nullif(btrim(coalesce(p_doc->>'document_id', '')), '');
  v_hearing_id text := nullif(btrim(coalesce(p_doc->>'hearing_id', '')), '');
  v_content_hash text := nullif(btrim(coalesce(p_doc->>'content_hash', '')), '');
  v_content_markdown text;
  v_normalized_md text;
  v_computed_hash text;
  v_ingest_status text;
  v_chunk_count int;
  v_nonempty_chunks int;
  v_existing_hash text;
  v_existing_chunker text;
  v_incoming_chunker text := 'md-sections-v1';
  v_hearing_doc_id uuid;
  v_inserted int := 0;
  v_kept int[] := '{}';
  v_chunk jsonb;
  v_idx int;
  v_meta jsonb;
  v_section_title text;
  v_heading_path text;
  v_page int;
  v_page_start int;
  v_page_end int;
  v_content text;
  v_raw text;
  v_validation jsonb;
BEGIN
  IF v_target NOT IN ('sak', 'horing') THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'invalid_target');
  END IF;

  IF p_doc IS NULL OR jsonb_typeof(p_doc) <> 'object' THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'invalid_doc');
  END IF;

  IF v_document_id IS NULL THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'missing_document_id');
  END IF;

  IF p_chunks IS NULL OR jsonb_typeof(p_chunks) <> 'array' THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'chunks_must_be_array');
  END IF;

  v_chunk_count := jsonb_array_length(p_chunks);
  IF v_chunk_count = 0 THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'empty_chunks');
  END IF;

  IF v_chunk_count > 2000 THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'too_many_chunks');
  END IF;

  SELECT count(*)::int
  INTO v_nonempty_chunks
  FROM jsonb_array_elements(p_chunks) elem
  WHERE coalesce(btrim(coalesce(elem->>'content', '')), '') <> '';

  IF coalesce(v_nonempty_chunks, 0) = 0 THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'empty_chunks');
  END IF;

  v_validation := public._n8n_docling_validate_doc(p_doc);
  IF v_validation IS NOT NULL THEN
    RETURN v_validation;
  END IF;

  v_validation := public._n8n_docling_validate_chunks(p_chunks);
  IF v_validation IS NOT NULL THEN
    RETURN v_validation;
  END IF;

  IF p_doc ? 'content_markdown' THEN
    v_content_markdown := nullif(p_doc->>'content_markdown', '');
    v_normalized_md := regexp_replace(coalesce(v_content_markdown, ''), E'\r\n', E'\n', 'g');
    v_normalized_md := regexp_replace(
      v_normalized_md,
      '^[[:space:]' || chr(65279) || ']+|[[:space:]' || chr(65279) || ']+$',
      '',
      'g'
    );
    IF v_normalized_md <> '' THEN
      v_computed_hash := encode(sha256(convert_to(v_normalized_md, 'UTF8')), 'hex');
      IF v_content_hash IS NOT NULL AND v_content_hash <> v_computed_hash THEN
        RETURN jsonb_build_object('status', 'error', 'error', 'content_hash_mismatch');
      END IF;
      IF v_content_hash IS NULL THEN
        v_content_hash := v_computed_hash;
      END IF;
    END IF;
  END IF;

  IF p_doc ? 'content_markdown' AND coalesce(btrim(coalesce(v_content_markdown, '')), '') <> '' THEN
    v_ingest_status := 'converted';
  ELSIF p_doc ? 'ingest_status' THEN
    v_ingest_status := coalesce(nullif(btrim(p_doc->>'ingest_status'), ''), 'pending');
  ELSE
    v_ingest_status := NULL;
  END IF;

  IF v_target = 'sak' THEN
    IF v_issue_id IS NULL THEN
      RETURN jsonb_build_object('status', 'error', 'error', 'missing_issue_id');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.stortinget_issues i WHERE i.id = v_issue_id) THEN
      RETURN jsonb_build_object('status', 'skipped_no_issue');
    END IF;

    SELECT d.content_hash, d.chunker
    INTO v_existing_hash, v_existing_chunker
    FROM public.stortinget_issue_documents d
    WHERE d.issue_id = v_issue_id
      AND d.document_id = v_document_id;

    -- Chunkerless payload keeps stored chunker for compare/write; first insert defaults to md-sections-v1.
    IF p_doc ? 'chunker' THEN
      v_incoming_chunker := coalesce(nullif(btrim(coalesce(p_doc->>'chunker', '')), ''), 'md-sections-v1');
    ELSE
      v_incoming_chunker := coalesce(nullif(btrim(v_existing_chunker), ''), 'md-sections-v1');
    END IF;

    IF v_content_hash IS NOT NULL
      AND v_existing_hash IS NOT NULL
      AND v_content_hash = v_existing_hash
      AND coalesce(nullif(btrim(v_existing_chunker), ''), 'md-sections-v1') = v_incoming_chunker THEN
      RETURN jsonb_build_object(
        'status', 'unchanged',
        'document_id', v_document_id,
        'chunks', v_nonempty_chunks
      );
    END IF;

    INSERT INTO public.stortinget_issue_documents (
      issue_id,
      document_id,
      title,
      document_type,
      source_url,
      content_hash,
      content_markdown,
      markdown_source,
      page_count,
      ingest_version,
      chunker,
      pdf_url,
      ingest_status,
      chunks_status,
      fetched_at
    )
    VALUES (
      v_issue_id,
      v_document_id,
      coalesce(nullif(btrim(coalesce(p_doc->>'title', '')), ''), 'Dokument'),
      coalesce(
        nullif(btrim(coalesce(p_doc->>'document_kind', p_doc->>'document_type', '')), ''),
        'unknown'
      ),
      nullif(btrim(coalesce(p_doc->>'source_url', '')), ''),
      v_content_hash,
      v_content_markdown,
      nullif(btrim(coalesce(p_doc->>'markdown_source', '')), ''),
      CASE WHEN p_doc ? 'page_count' THEN (p_doc->>'page_count')::int ELSE NULL END,
      nullif(btrim(coalesce(p_doc->>'ingest_version', '')), ''),
      v_incoming_chunker,
      nullif(btrim(coalesce(p_doc->>'pdf_url', '')), ''),
      coalesce(v_ingest_status, 'pending'),
      'pending',
      coalesce((p_doc->>'fetched_at')::timestamptz, now())
    )
    ON CONFLICT (issue_id, document_id) DO UPDATE SET
      title = CASE
        WHEN p_doc ? 'title'
          THEN coalesce(
            nullif(btrim(coalesce(p_doc->>'title', '')), ''),
            public.stortinget_issue_documents.title,
            'Dokument'
          )
        ELSE public.stortinget_issue_documents.title
      END,
      document_type = CASE
        WHEN p_doc ? 'document_kind' OR p_doc ? 'document_type'
          THEN coalesce(
            nullif(btrim(coalesce(p_doc->>'document_kind', p_doc->>'document_type', '')), ''),
            public.stortinget_issue_documents.document_type,
            'unknown'
          )
        ELSE public.stortinget_issue_documents.document_type
      END,
      source_url = CASE
        WHEN p_doc ? 'source_url'
          THEN coalesce(
            nullif(btrim(coalesce(p_doc->>'source_url', '')), ''),
            public.stortinget_issue_documents.source_url
          )
        ELSE public.stortinget_issue_documents.source_url
      END,
      content_hash = coalesce(v_content_hash, public.stortinget_issue_documents.content_hash),
      content_markdown = CASE WHEN p_doc ? 'content_markdown' THEN v_content_markdown ELSE public.stortinget_issue_documents.content_markdown END,
      markdown_source = CASE WHEN p_doc ? 'markdown_source' THEN nullif(btrim(p_doc->>'markdown_source'), '') ELSE public.stortinget_issue_documents.markdown_source END,
      page_count = CASE WHEN p_doc ? 'page_count' THEN (p_doc->>'page_count')::int ELSE public.stortinget_issue_documents.page_count END,
      ingest_version = CASE WHEN p_doc ? 'ingest_version' THEN nullif(btrim(p_doc->>'ingest_version'), '') ELSE public.stortinget_issue_documents.ingest_version END,
      chunker = v_incoming_chunker,
      pdf_url = CASE WHEN p_doc ? 'pdf_url' THEN nullif(btrim(p_doc->>'pdf_url'), '') ELSE public.stortinget_issue_documents.pdf_url END,
      ingest_status = coalesce(v_ingest_status, public.stortinget_issue_documents.ingest_status),
      chunks_status = 'pending',
      fetched_at = CASE WHEN p_doc ? 'fetched_at' THEN (p_doc->>'fetched_at')::timestamptz ELSE public.stortinget_issue_documents.fetched_at END;

    FOR v_chunk IN SELECT value FROM jsonb_array_elements(p_chunks)
    LOOP
      v_content := coalesce(v_chunk->>'content', '');
      IF coalesce(btrim(v_content), '') = '' THEN
        CONTINUE;
      END IF;

      v_idx := (v_chunk->>'chunk_index')::int;
      v_meta := coalesce(v_chunk->'metadata', '{}'::jsonb);

      v_heading_path := nullif(btrim(coalesce(v_meta->>'heading_path', v_chunk->>'heading_path', '')), '');
      v_section_title := nullif(btrim(coalesce(v_meta->>'section_title', v_chunk->>'section_title', v_heading_path, '')), '');

      v_page_start := NULL;
      v_page_end := NULL;
      v_page := NULL;

      IF v_chunk ? 'page_start' OR (v_meta ? 'page_start') THEN
        v_raw := nullif(btrim(coalesce(v_meta->>'page_start', v_chunk->>'page_start', '')), '');
        IF v_raw IS NOT NULL THEN v_page_start := v_raw::int; END IF;
      END IF;

      IF v_chunk ? 'page_end' OR (v_meta ? 'page_end') THEN
        v_raw := nullif(btrim(coalesce(v_meta->>'page_end', v_chunk->>'page_end', '')), '');
        IF v_raw IS NOT NULL THEN v_page_end := v_raw::int; END IF;
      END IF;

      IF v_chunk ? 'page' OR (v_meta ? 'page') THEN
        v_raw := nullif(btrim(coalesce(v_meta->>'page', v_chunk->>'page', '')), '');
        IF v_raw IS NOT NULL THEN v_page := v_raw::int; END IF;
      END IF;

      v_page := coalesce(v_page, v_page_start);

      v_meta := v_meta
        || jsonb_strip_nulls(jsonb_build_object(
          'issue_id', v_issue_id,
          'document_id', v_document_id,
          'content_hash', coalesce(v_chunk->>'content_hash', v_content_hash),
          'section_title', v_section_title,
          'heading_path', coalesce(v_heading_path, v_section_title),
          'page', v_page,
          'page_start', v_page_start,
          'page_end', coalesce(v_page_end, v_page_start, v_page)
        ));

      INSERT INTO public.document_chunks (
        issue_id,
        document_id,
        chunk_index,
        content,
        embedding_v2_status,
        metadata
      )
      VALUES (
        v_issue_id,
        v_document_id,
        v_idx,
        v_content,
      'pending',
        v_meta
      )
      ON CONFLICT (issue_id, document_id, chunk_index) DO UPDATE SET
        content = EXCLUDED.content,
        metadata = EXCLUDED.metadata,
      embedding_v2 = CASE
          WHEN public.document_chunks.content IS DISTINCT FROM EXCLUDED.content THEN NULL
          ELSE public.document_chunks.embedding_v2
        END,
        embedding_v2_status = CASE
          WHEN public.document_chunks.content IS DISTINCT FROM EXCLUDED.content THEN 'pending'
          ELSE public.document_chunks.embedding_v2_status
        END,
        embedding_v2_attempts = CASE
          WHEN public.document_chunks.content IS DISTINCT FROM EXCLUDED.content THEN 0
          ELSE public.document_chunks.embedding_v2_attempts
        END;

      v_kept := array_append(v_kept, v_idx);
      v_inserted := v_inserted + 1;
    END LOOP;

    DELETE FROM public.document_chunks c
    WHERE c.issue_id = v_issue_id
      AND c.document_id = v_document_id
      AND c.hearing_document_id IS NULL
      AND NOT (c.chunk_index = ANY (v_kept));

    RETURN jsonb_build_object(
      'status', 'upserted',
      'document_id', v_document_id,
      'chunks', v_inserted
    );
  END IF;

  IF v_hearing_id IS NULL THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'missing_hearing_id');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.stortinget_hearings h WHERE h.id = v_hearing_id) THEN
    RETURN jsonb_build_object('status', 'error', 'error', 'missing_hearing');
  END IF;

  IF v_issue_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.stortinget_issues i WHERE i.id = v_issue_id) THEN
    RETURN jsonb_build_object('status', 'skipped_no_issue');
  END IF;

  SELECT d.content_hash, d.id, d.chunker
  INTO v_existing_hash, v_hearing_doc_id, v_existing_chunker
  FROM public.hearing_documents d
  WHERE d.hearing_id = v_hearing_id
    AND d.external_key = v_document_id;

  IF p_doc ? 'chunker' THEN
    v_incoming_chunker := coalesce(nullif(btrim(coalesce(p_doc->>'chunker', '')), ''), 'md-sections-v1');
  ELSE
    v_incoming_chunker := coalesce(nullif(btrim(v_existing_chunker), ''), 'md-sections-v1');
  END IF;

  IF v_content_hash IS NOT NULL
    AND v_existing_hash IS NOT NULL
    AND v_content_hash = v_existing_hash
    AND coalesce(nullif(btrim(v_existing_chunker), ''), 'md-sections-v1') = v_incoming_chunker THEN
    RETURN jsonb_build_object(
      'status', 'unchanged',
      'document_id', v_document_id,
      'chunks', v_nonempty_chunks
    );
  END IF;

  INSERT INTO public.hearing_documents (
    hearing_id,
    external_key,
    title,
    kind,
    document_kind,
    source_url,
    pdf_url,
    markdown,
    content_markdown,
    content_hash,
    chunker,
    page_count,
    ingest_status,
    chunks_status,
    status,
    fetched_at,
    updated_at
  )
  VALUES (
    v_hearing_id,
    v_document_id,
    coalesce(nullif(btrim(coalesce(p_doc->>'title', '')), ''), 'Dokument'),
    coalesce(nullif(btrim(coalesce(p_doc->>'document_kind', p_doc->>'kind', '')), ''), 'unknown'),
    coalesce(nullif(btrim(coalesce(p_doc->>'document_kind', p_doc->>'kind', '')), ''), 'unknown'),
    nullif(btrim(coalesce(p_doc->>'source_url', '')), ''),
    nullif(btrim(coalesce(p_doc->>'pdf_url', '')), ''),
    v_content_markdown,
    v_content_markdown,
    v_content_hash,
    v_incoming_chunker,
    CASE
      WHEN p_doc ? 'page_count' AND p_doc->>'page_count' IS NOT NULL THEN (p_doc->>'page_count')::int
      ELSE NULL
    END,
    coalesce(v_ingest_status, 'pending'),
    'pending',
    'converted',
    coalesce((p_doc->>'fetched_at')::timestamptz, now()),
    now()
  )
  ON CONFLICT (hearing_id, external_key) DO UPDATE SET
    title = CASE
      WHEN p_doc ? 'title'
        THEN coalesce(
          nullif(btrim(coalesce(p_doc->>'title', '')), ''),
          public.hearing_documents.title,
          'Dokument'
        )
      ELSE public.hearing_documents.title
    END,
    kind = CASE
      WHEN p_doc ? 'document_kind' OR p_doc ? 'kind'
        THEN coalesce(
          nullif(btrim(coalesce(p_doc->>'document_kind', p_doc->>'kind', '')), ''),
          public.hearing_documents.kind,
          'unknown'
        )
      ELSE public.hearing_documents.kind
    END,
    document_kind = CASE
      WHEN p_doc ? 'document_kind' OR p_doc ? 'kind'
        THEN coalesce(
          nullif(btrim(coalesce(p_doc->>'document_kind', p_doc->>'kind', '')), ''),
          public.hearing_documents.document_kind,
          'unknown'
        )
      ELSE public.hearing_documents.document_kind
    END,
    source_url = CASE
      WHEN p_doc ? 'source_url'
        THEN coalesce(
          nullif(btrim(coalesce(p_doc->>'source_url', '')), ''),
          public.hearing_documents.source_url
        )
      ELSE public.hearing_documents.source_url
    END,
    pdf_url = CASE WHEN p_doc ? 'pdf_url' THEN nullif(btrim(p_doc->>'pdf_url'), '') ELSE public.hearing_documents.pdf_url END,
    markdown = CASE WHEN p_doc ? 'content_markdown' THEN v_content_markdown ELSE public.hearing_documents.markdown END,
    content_markdown = CASE WHEN p_doc ? 'content_markdown' THEN v_content_markdown ELSE public.hearing_documents.content_markdown END,
    content_hash = coalesce(v_content_hash, public.hearing_documents.content_hash),
    chunker = v_incoming_chunker,
    page_count = CASE
      WHEN p_doc ? 'page_count' AND p_doc->>'page_count' IS NOT NULL
        THEN (p_doc->>'page_count')::int
      WHEN p_doc ? 'page_count'
        THEN NULL
      ELSE public.hearing_documents.page_count
    END,
    ingest_status = coalesce(v_ingest_status, public.hearing_documents.ingest_status),
    chunks_status = 'pending',
    status = 'converted',
    fetched_at = CASE WHEN p_doc ? 'fetched_at' THEN (p_doc->>'fetched_at')::timestamptz ELSE public.hearing_documents.fetched_at END,
    updated_at = now()
  RETURNING id INTO v_hearing_doc_id;

  v_kept := '{}';
  v_inserted := 0;

  FOR v_chunk IN SELECT value FROM jsonb_array_elements(p_chunks)
  LOOP
    v_content := coalesce(v_chunk->>'content', '');
    IF coalesce(btrim(v_content), '') = '' THEN
      CONTINUE;
    END IF;

    v_idx := (v_chunk->>'chunk_index')::int;
    v_meta := coalesce(v_chunk->'metadata', '{}'::jsonb);

    v_heading_path := nullif(btrim(coalesce(v_meta->>'heading_path', v_chunk->>'heading_path', '')), '');
    v_section_title := nullif(btrim(coalesce(v_meta->>'section_title', v_chunk->>'section_title', v_heading_path, '')), '');

    v_page_start := NULL;
    v_page_end := NULL;
    v_page := NULL;

    IF v_chunk ? 'page_start' OR (v_meta ? 'page_start') THEN
      v_raw := nullif(btrim(coalesce(v_meta->>'page_start', v_chunk->>'page_start', '')), '');
      IF v_raw IS NOT NULL THEN v_page_start := v_raw::int; END IF;
    END IF;

    IF v_chunk ? 'page_end' OR (v_meta ? 'page_end') THEN
      v_raw := nullif(btrim(coalesce(v_meta->>'page_end', v_chunk->>'page_end', '')), '');
      IF v_raw IS NOT NULL THEN v_page_end := v_raw::int; END IF;
    END IF;

    IF v_chunk ? 'page' OR (v_meta ? 'page') THEN
      v_raw := nullif(btrim(coalesce(v_meta->>'page', v_chunk->>'page', '')), '');
      IF v_raw IS NOT NULL THEN v_page := v_raw::int; END IF;
    END IF;

    v_page := coalesce(v_page, v_page_start);

    v_meta := v_meta
      || jsonb_strip_nulls(jsonb_build_object(
        'hearing_id', v_hearing_id,
        'issue_id', v_issue_id,
        'document_id', v_document_id,
        'content_hash', coalesce(v_chunk->>'content_hash', v_content_hash),
        'section_title', v_section_title,
        'heading_path', coalesce(v_heading_path, v_section_title),
        'page', v_page,
        'page_start', v_page_start,
        'page_end', coalesce(v_page_end, v_page_start, v_page)
      ));

    INSERT INTO public.document_chunks (
      hearing_id,
      hearing_document_id,
      issue_id,
      document_id,
      chunk_index,
      content,
      embedding_v2_status,
      metadata
    )
    VALUES (
      v_hearing_id,
      v_hearing_doc_id,
      NULL,
      v_document_id,
      v_idx,
      v_content,
      'pending',
      v_meta
    )
    ON CONFLICT (hearing_document_id, chunk_index) WHERE hearing_document_id IS NOT NULL DO UPDATE SET
      content = EXCLUDED.content,
      metadata = EXCLUDED.metadata,
      embedding_v2 = CASE
        WHEN public.document_chunks.content IS DISTINCT FROM EXCLUDED.content THEN NULL
        ELSE public.document_chunks.embedding_v2
      END,
      embedding_v2_status = CASE
        WHEN public.document_chunks.content IS DISTINCT FROM EXCLUDED.content THEN 'pending'
        ELSE public.document_chunks.embedding_v2_status
      END,
      embedding_v2_attempts = CASE
        WHEN public.document_chunks.content IS DISTINCT FROM EXCLUDED.content THEN 0
        ELSE public.document_chunks.embedding_v2_attempts
      END;

    v_kept := array_append(v_kept, v_idx);
    v_inserted := v_inserted + 1;
  END LOOP;

  DELETE FROM public.document_chunks c
  WHERE c.hearing_document_id = v_hearing_doc_id
    AND NOT (c.chunk_index = ANY (v_kept));

  RETURN jsonb_build_object(
    'status', 'upserted',
    'document_id', v_document_id,
    'chunks', v_inserted
  );
END;
$$;


DROP FUNCTION IF EXISTS public.match_issue_document_chunks(text, vector, int);
DROP FUNCTION IF EXISTS public.n8n_match_issue_document_chunks(text, text, int);
DROP FUNCTION IF EXISTS public.n8n_list_pending_document_chunks(text, int);
DROP FUNCTION IF EXISTS public.n8n_save_document_embedding(uuid, vector);
DROP FUNCTION IF EXISTS public.n8n_save_document_embedding(uuid, text);

DROP INDEX IF EXISTS public.document_chunks_embedding_pending_idx;

ALTER TABLE public.document_chunks
  DROP COLUMN IF EXISTS embedding,
  DROP COLUMN IF EXISTS embedding_status;

REVOKE ALL ON FUNCTION public.admin_get_kilde_overview(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_get_embedding_coverage(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_kilde_overview(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_embedding_coverage(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.n8n_replace_hearing_document_chunks(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.n8n_list_pending_hearing_document_chunks(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_replace_hearing_document_chunks(uuid, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.n8n_list_pending_hearing_document_chunks(int) TO service_role;

REVOKE ALL ON FUNCTION public.fm_estimate_pending_chunk_count(boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.n8n_embedding_backlog_health() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fm_estimate_pending_chunk_count(boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.n8n_embedding_backlog_health() TO service_role;

REVOKE ALL ON FUNCTION public.n8n_finalize_document_storage(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reclaim_document_body_storage() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.n8n_list_issues_missing_ai_summary(int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.n8n_pipeline_health() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.n8n_upsert_docling_document(text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.n8n_finalize_document_storage(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.reclaim_document_body_storage() TO service_role;
GRANT EXECUTE ON FUNCTION public.n8n_list_issues_missing_ai_summary(int) TO service_role;
GRANT EXECUTE ON FUNCTION public.n8n_pipeline_health() TO service_role;
GRANT EXECUTE ON FUNCTION public.n8n_upsert_docling_document(text, jsonb, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
