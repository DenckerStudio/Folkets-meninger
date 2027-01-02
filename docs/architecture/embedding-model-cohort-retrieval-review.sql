-- REVIEW ONLY / SYNTHETIC TEST QUERY. NOT A SUPABASE MIGRATION.
-- The relations below exist only in the isolated PGlite test fixture.
-- Do not run on production. No DDL, data writes, model calls or production reads.
-- This exact-ranking example demonstrates predicate placement, not ANN performance.
-- $1 vector(3), $2 verified query space ID (NULL if unknown), $3 query text,
-- $4 optional issue ID, $5 optional hearing ID, $6 result limit.
WITH params AS (
  SELECT $1::vector(3) AS q, $2::text AS query_space_id,
         nullif(btrim($3::text), '') AS query_text,
         $4::text AS issue_id, $5::text AS hearing_id,
         greatest(1, least($6::int, 24)) AS k
),
verified_query AS (
  -- This registry represents an independently verified artifact+processing
  -- contract. A caller's arbitrary model string is not proof of compatibility.
  SELECT p.*, c.stored_model_tag, c.space_id AS verified_space_id
  FROM params p
  LEFT JOIN review_verified_cohorts c
    ON c.space_id = p.query_space_id AND c.verified
),
scoped AS (
  SELECT r.*
  FROM review_chunks r CROSS JOIN params p
  WHERE (
    p.hearing_id IS NOT NULL AND p.issue_id IS NULL
    AND r.hearing_id = p.hearing_id AND r.hearing_document_id IS NOT NULL
    AND r.issue_id IS NULL
  ) OR (
    p.hearing_id IS NULL AND r.hearing_document_id IS NULL
    AND r.issue_id IS NOT NULL AND (p.issue_id IS NULL OR r.issue_id = p.issue_id)
  )
),
sem_candidates AS (
  SELECT r.id, r.chunk_index, r.embedding_v2_model AS semantic_model_tag,
         p.verified_space_id AS semantic_space_id,
         r.embedding_v2 <=> p.q AS distance
  FROM scoped r CROSS JOIN verified_query p
  WHERE p.q IS NOT NULL
    AND p.verified_space_id IS NOT NULL
    AND r.embedding_v2 IS NOT NULL
    AND r.embedding_v2_status = 'ready'
    -- Before nearest-neighbor ORDER BY and LIMIT, never after.
    AND r.embedding_v2_model = p.stored_model_tag
  ORDER BY distance, r.id
  LIMIT (SELECT k FROM params)
),
semantic AS (
  SELECT *, row_number() OVER (ORDER BY distance, id) AS sem_rank
  FROM sem_candidates
),
lex_candidates AS (
  SELECT r.id, r.chunk_index,
         ts_rank_cd(to_tsvector('simple', r.content), plainto_tsquery('simple', p.query_text)) AS score_lexical
  FROM scoped r CROSS JOIN params p
  WHERE p.query_text IS NOT NULL
    AND to_tsvector('simple', r.content) @@ plainto_tsquery('simple', p.query_text)
  -- Deliberately no vector, model_tag, or embedding status predicate here.
  ORDER BY score_lexical DESC, r.id
  LIMIT (SELECT k FROM params)
),
lexical AS (
  SELECT *, row_number() OVER (ORDER BY score_lexical DESC, id) AS lex_rank
  FROM lex_candidates
),
fused AS (
  SELECT coalesce(s.id, l.id) AS id,
         l.score_lexical,
         CASE WHEN s.id IS NOT NULL THEN 1 - s.distance END AS score_semantic,
         s.semantic_space_id,
         s.semantic_model_tag,
         coalesce(1.0 / (60 + l.lex_rank), 0.0) + coalesce(1.0 / (60 + s.sem_rank), 0.0) AS score_fused
  FROM semantic s FULL OUTER JOIN lexical l ON l.id = s.id
)
SELECT r.id, r.issue_id, r.hearing_id, r.document_id, r.chunk_index,
       f.score_lexical, f.score_semantic, f.semantic_space_id, f.semantic_model_tag, f.score_fused
FROM fused f JOIN scoped r ON r.id = f.id
ORDER BY f.score_fused DESC, r.id
LIMIT (SELECT k FROM params);
