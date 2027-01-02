# Embedding model isolation (FM14) — review only

**Status:** review proposal, not a migration, not a deployed retrieval change.
Repository snapshot #704, commit
`bfbc891b46864da63f7bded5c1a727dd9ca34d6a`.
No production query, model download/inference, data rewrite, index creation or
schema change is part of this proposal.

## Why this matters; evidence and limitations

A separate authorized read-only public-source production audit reported a
sample of 94 rows (79 `bge-m3`, 15 `bge-m3:Q8_0` legacy GGUF/LM Studio) over
34 known associations, four document IDs and eight positions. Seven
byte-identical text/position cross-tag pairs had cosine distances
0.351127–0.546391 (median 0.413380, similarity median 0.586620).
Thirteen same-tag comparison pairs had distance 0.000000.

That is a strong *compatibility warning*, not a natural-query retrieval
benchmark, an estimate of corpus-wide error, or evidence that quantization
alone caused the difference. Provider, model artifact, tokenizer, pooling,
truncation or preprocessing may differ. Equal dimension (1024) and even
equal requested model names do not prove a common vector space. Identical text
does not prove the same model or correct case association either. Never
rename historical tags or compare raw scores from unknown spaces to hide
the problem.

## Exact repository audit

| Read or ranking path | Current behavior / gap |
|---|---|
| `lib/chat/query-embed.ts` → central Ollama /api/embed | Validates one finite nonzero 1024-dim vector, but returns a naked number array. Request uses `EMBED_QUERY_MODEL` or `bge-m3`; no independently verified artifact identity and no actual response-model check. |
| `lib/chat/rag.ts` → `search_chunks_hybrid` | Requests central vector or null; topic context reuses naked vector. Current exact SQL `20261207200000_search_chunks_hybrid_lexical_fast.sql` has semantic CTEs `issue_sem_ann_open`, `issue_sem_scoped`, `hearing_sem_ann`: nonnull/ready only, no model predicate. Global ANN top64/200 and scoped/hearing top branch limit occur before further enrichment; late filtering cannot recover candidates consumed by the wrong cohort. |
| `lib/chat/vector-search.ts` + `rag.ts` → `match_issue_document_chunks_v2` | Current `20261201120000_embedding_v2_read_paths.sql` scopes issue and ready, but not model; returns id/document/index/content/similarity, no model. #698 re-verifies exact chunk row/case/body/position for provenance **after** ranking, without a semantic cohort proof. No vector egress via session's table read. |
| `lib/search/stortinget-issue-ranking.ts`, `lib/search/topic-around-search.ts`, `lib/sources/stortinget-search.ts`, `lib/research/debate-summaries/sak-search.ts` | All invoke same hybrid RPC with central vectors (or null where supported). Utforsk has lexical filter fallback; source search and debate-summary candidates also have lexical/FTS paths; topic-around currently returns `embedding_unavailable` rather than a ranked fallback when its vector is missing. Separate UI status/fallback work needed; never claim no sources because vectors were unavailable. |
| `lib/chat/hearing-rag.ts` | Currently passes **null** query_embedding; no hearing semantic comparison in this caller. Scoped hybrid lexical and global lexical fallback remain. #704 verifies chunk/document hearing identity. SQL hearing semantic branch exists for other/future callers and requires the same filter. |
| `20261022103000_docling_ingest_and_embedding_v2_rpcs.sql` → `match_document_chunks_v2` | General vector RPC has no model predicate and does not require ready status; legacy issue filter also allows metadata alias. No current checked-in runtime caller found by name outside migration/docs. Service role only; external/n8n caller audit outstanding. |
| `20261207120000_drop_legacy_embedding_v1.sql` → `n8n_match_issue_document_chunks_v2(text,text,int)` | Service-role text-vector wrapper calls untagged issue-vector RPC; no query model parameter. Checked-in workflows do not call this by name; live n8n/external caller inventory is required before changing behavior. |
| `lib/sak/similar-issues-load.ts` → `search_similar_stortinget_issues` | `20261115120000_similar_stortinget_issues_embedding_v2.sql` averages every nonnull source-case vector, then compares all other nonnull issue vectors. No model or ready constraint on either side. Mixed-space centroid is invalid; filtering only candidates would not repair the centroid. Existing app independently filters candidates by topic evidence, which is retained but cannot fix ranking. |
| `evals/rag/lib/retrieval.ts`, `evals/rag/lib/embed.ts` | Isolated eval stack invokes same untagged analytic RPCs. Synthetic baseline nomic vs bge evaluations are not production measurements. Adjust eval harness to exercise versioned contracts, always keep held-out judgments separate from tuning. |

The primary hybrid RPC and general matcher are service-role-only; the issue
matcher currently grants anon/authenticated and uses SECURITY INVOKER, existing
contract preserved where justified. Similar-issue RPC service-role-only.
No extra table read privileges or embedding egress should be introduced.
Do not infer production schema state from this repository: confirm exact
functions/grants and active callers read-only before any migration.

BYOK `createOllamaVectorizer` in `lib/chat/vector-search.ts` produces a
768-dimension legacy nomic vector, and is still threaded from
`app/api/chat/route.ts` via chat tools. But current `rag.ts`
`searchChunks(..., _vectorize, ...)` intentionally does not consume it:
the active document query paths use central 1024-dimension embeddings.
Do not accidentally re-enable BYOK or mix 768-dimensional user vectors
with the active document index. The broad topic-context empty note currently
says no excerpts are indexed when retrieval returns no chunks; when
introducing cohort isolation, distinguish no verified matches or unavailable
semantic retrieval from independently known no indexed documents.

Separate editorial stores also warrant later review but are not part of the
same Stortinget document-chunk cohort sample: `source_items.embedding` /
`embedding_model`, `content_feedback.embedding` and service-role
`n8n_match_source_items`, `n8n_feedback_examples`,
`n8n_feedback_similarity`, `n8n_set_feedback_embedding`
(`20261021120000_content_feedback.sql` and
`20261021150000_source_items_n8n_fields.sql`) accept dimension-validated
vectors without a verified-space comparison; feedback setter does not record a
model tag. Do not silently mix these stores with parliamentary vectors, and do
not assume their current cohort from the document sample. Separate approved
audit if those semantic scores influence editorial workflow decisions.

## Ingest identity and archival/version safeguards

- `lib/backfill-embedding-v2/provider.ts` resolves label priority explicit
  configured tag > reported model > default `bge-m3`. In
  `endpoints.ts` the tag is resolved before embedding and can default to
  `bge-m3` while `apiModel` is independently configured.
  `ollama-embed.ts` returns the requested model as `reportedModel`,
  not the actual response model. Consequently worker and
  `lib/embedding-v2/run-ingest-batches.ts` can persist a plausible label
  that is not independently proved to match the artifact.
- `scripts/backfill-embedding-v2.ts` checks endpoint compatibility before
  claiming work; `lib/backfill-embedding-v2/preflight.ts` compares 20 fixed
  Norwegian texts at cosine >= 0.99. Preserve it, but make it compare the
  *actual configured central query model* against each actual worker model,
  not both endpoints using the same supplied backfill apiModel. Fast-lane
  ingest builds its own endpoint/tag. The current tag preflight is not an
  immutable artifact receipt, and it does not retrospectively certify legacy
  rows.
- `save_embeddings_v2` in the lease migration
  `20261026110300_embedding_v2_chunk_leases.sql` validates dimensions,
  writes `embedding_v2_model` from caller label (may be null), and checks
  worker lease when provided. Current workers call `p_force:false`, and
  claim missing/pending vectors only. `buildSaveRows` emits UUID and vector,
  not a text hash/model receipt. Do not use broad `p_force:true` or
  mass-reset nonmatching rows.
- `lib/stortinget-document-ingest.server.ts` preserves unchanged ready
  vectors and resets changed content. Existing document-source
  `metadata.content_hash` is not always the hash of the exact chunk bytes
  passed to the embedder. Preserve unchanged bytes, association and archival
  rows. A fresh embedding must be tied to exact UTF-8 input hash, immutable
  chunk row/version, case or hearing association, position, and embedding
  artifact/preprocessing receipt. Treat same-text different-case associations
  separately; #698/#704 verification still applies.
- Existing `docs/architecture/document-chunk-version-fence-draft.sql` is
  explicitly review-only: rotate chunk UUID and invalidate stale lease on
  changed content; do not assume applied. Verify a safe version/content
  compare-and-swap before any targeted reembedding. Preserve source snapshot,
  archiving and case-binding rules. The existing
  `fm_chunk_has_usable_embedding` predicate is a lifecycle/body-cleanup gate:
  a search-space mismatch is **not** a reason to discard source text,
  archive/de-index a document, or mutate lifecycle readiness automatically.
  Track searchable-cohort coverage separately.

## Proposed staged contract (no implementation/migration here)

1. Establish an independently verified immutable embedding-space identity:
   artifact checksum/digest and exact backend/model/tokenizer/pooling,
   preprocessing/truncation, dimension and normalization contract. Record
   actual central `/api/embed` model identity and configure explicit
   trusted endpoint/alias mapping. Requested model/model-tag is descriptive,
   not an attestation. A historical tag maps to a space only when verified;
   null, blank, ambiguous, unknown or inconsistent tags do not qualify.
   Same label on two different artifacts must not become one space. If
   mapping cannot be proved at row/cohort level, treat as unresolved.
2. Carry a validated query envelope (vector, verified space ID, explicit
   compatibility status) through all caller sites; a naked vector or
   unverified model/alias cannot authorize semantic scoring. Reuse the
   envelope unchanged across multiple case searches, including global source,
   Utforsk, topic, debate-summary and eval paths. If actual endpoint identity
   changes or query fails, pass no semantic vector and surface the lexical
   path; do not use an old untagged query to recover.
3. Review additive, unambiguous versioned RPC names/signatures, e.g.
   `search_chunks_hybrid_cohort_v1`, `match_issue_document_chunks_cohort_v1`,
   and matching general/n8n/similar-case variants. New semantic candidates
   require exact verified stored space, ready status, nonnull vector, original
   scope/provenance constraints. In the main hybrid, put the predicate inside
   all three semantic CTEs **before** ORDER BY and LIMIT, and do not postfilter
   ranked legacy mixed lists. Keep lexical FTS/trigram/ILIKE lanes and valid
   case/hearing source metadata independent of embedding model/status.
   Current hybrid `fallback_scores` permits ILIKE only when `p.qemb IS NULL`;
   if a verified query has zero eligible semantic rows, do not suppress that
   lexical safety net merely because a vector was submitted. Preserve it
   when no semantic or ranked lexical candidates survive. Unknown/no
   semantic vector produces lexical-only hybrid with semantic
   ranks null. Expose restricted provenance/availability metrics (which
   verified space actually provided a semantic contribution); never put a
   false semantic model label on a lexical-only hit. For #698/#704 reread,
   additionally compare returned verified cohort and current stored row
   identity before using semantic score as evidence, not vector bytes.
4. Preserve backward compatibility safely: do not replace old signature with
   an overloaded default argument and risk ambiguous PostgREST resolution.
   First inventory exact active legacy readers/writers (including n8n text
   wrapper, evals and direct RPC consumers), test unchanged role access and
   new schema/cache reload in isolated DB. Updated callers use new vetted
   RPC only; if missing, call old hybrid **with query_embedding=NULL** or
   known text-only fallback, not old semantic RPC. Vector-only legacy calls
   have no lexical query; migrate their callers to explicit vetted contract
   before retiring old semantic behavior or returning explicit unavailable.
   Similar-case retrieval requires a same verified cohort for both source
   centroid and candidate, ready status on both, nonzero finite centroid, and independently verified
   topic/source evidence. When no verified source cohort, use verified
   lexical/metadata candidates or explicit unavailable instead of claiming
   no related cases. Never average mixed spaces.
5. ANN correctness and coverage are separate: SQL WHERE before LIMIT
   guarantees returned semantic rows are eligible, but pgvector approximate
   search on a mixed HNSW index can still underfill filtered results. Measure
   recall with exact scoped and global ranking on a restored copy. Consider
   verified-cohort partial indexes or a safe exact bounded scoped fallback
   if needed; do not create broad indexes/change search tuning on production
   now. Do not compare raw similarity/RRF across spaces unless separate
   independently embedded query per space and calibrated rank fusion have
   been reviewed.

## Deterministic isolated proof

`embedding-model-cohort-retrieval-review.sql` is a review-only exact
ranking query over synthetic fixture tables, not installation DDL. Run
`node --import tsx lib/chat/embedding-model-cohort-review.pglite.test.ts`.
It uses in-memory PGlite with real pgvector (synthetic dimension 3):
the wrong-space nearest score wins old unfiltered top-1; filtering after
LIMIT loses the right candidate, whereas the pre-limit verified-cohort
predicate gets the eligible nearest candidate. Tests check unknown/unverified
query space, no vector, blank/wrong/alias model tags, pending/failed rows,
mixed lexical+semantic lanes, matching scoped/global issue and hearing,
source separation, same-text cross-tag hashes, semantic provenance null for
lexical-only results, and fixture row preservation. It does **not** execute
production hybrid DDL, HNSW ANN or real query ranking.

## Next measured work and selective repair decision

- Record read-only aggregate coverage by verified/unknown tag, readiness,
  current/open case/hearing versus historical/archive, source kind, and
  unique association/position/hash; repeat sample provenance against actual
  central configured model/digest. Do not extract private user queries.
- Independent held-out official-source benchmark: fixed public query
  intents, manually judged relevant current case/hearing/document IDs and
  primary excerpts, hard negatives including same transcript under another
  case, historical and active cases, cross-tag and unknown coverage.
  Compare unchanged mixed baseline (read-only), lexical-only and
  same-cohort retrieval with exactly same frozen corpus/source snapshot.
  Optional separate existing model space only if actual compatible query
  model is already available and approved; no new download. Measure
  Recall@k, MRR/nDCG, precision/source-identity error, no-hit/abstention,
  lexical/semantic coverage and p50/p95 latency. Report actual confidence
  and sample size; no promises of 100% factual accuracy.
- Target reembedding only where needed: verified incompatible/unknown rows
  in current/active or relevant source associations that materially improve
  held-out coverage/quality, and any independently identified stale
  content-version rows. Keep already compatible unchanged embeddings.
  Historical cohorts remain available to lexical search, not deleted and
  not automatically relabeled. Do not blanket reembed the corpus.
- For a separately approved replacement, build immutable dry-run manifest
  (row UUID, source/association/position, exact chunk-input hash, prior
  model/space/status/timestamp and expected version/lease). Verify backup
  and isolated restore; retain the prior vector/provenance in restricted
  rollback backup, compare-and-swap only the exact still-current targeted
  row once verified replacement vector succeeds, never clear entire old
  cohort in anticipation. Preserve document/archive records. Stop on
  stale hash/lease, unknown artifact or shortfall; re-run held-out benchmark
  and monitor cohort/lexical coverage before any wider batch.

One adjacent provenance issue requires separate review: the scoped
`lib/sources/stortinget-search.ts` call passes the issue filter to hybrid RPC,
but calls `mapHybridChunkRow(record)` without the expected-issue argument
introduced in #698. Do not let the requested case URL repair a mismatched
returned case identity. This proposal does not change that runtime path.

No approval to modify live query behavior, schema, queue or embeddings is
implied by this review.
