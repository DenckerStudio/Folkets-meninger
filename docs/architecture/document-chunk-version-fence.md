# Review-only: content-version fence for embeddings

## Failure mode and scope

The HTML ingest writes chunks with `ON CONFLICT (issue_id, document_id, chunk_index)` and the document RPC uses the corresponding natural key for cases and hearings. A changed chunk retains the original UUID. Existing `save_embeddings_v2` accepts a row UUID and optional worker lease, not the content hash: a worker which read the old text can attach its vector after an in-place rewrite if the lease survives, or via a no-worker forced save. Clearing leases alone would not fence the latter.

Read-only catalogue check in the production schema (2027-01-02): no incoming foreign keys to `public.document_chunks`, no user-defined triggers on this table or `public.stortinget_issue_documents`, UUID primary key with `gen_random_uuid()`, nullable vector/model/timestamp/lease fields. The live document RPC has conflict updates and deletes but no embedding lease references. The live save and lease RPCs are present. This establishes a possible race, not a measurement of historical misembedded rows.

## Candidate

The non-migration SQL draft rotates the row UUID and clears all v2 vector state on a changed text update. Same text (including metadata-only updates) keeps the existing identity and vector state. Prior UUIDs cannot match a new text version even through the optional worker-less save API. No bulk rewrite or data recovery is performed. The guard refuses installation if incoming foreign keys exist. The draft itself rolls back.

The local PGlite test executes the actual case/hearing document RPC and the save control flow from the existing migration with a textual stand-in for the vector type because PGlite crashes executing that PL/pgSQL vector cast. The CI-only PostgreSQL test exercises the same stale UUID failure and candidate with real pgvector, then explicitly rolls back every fixture and trigger. Neither test is a real-world inference benchmark.

## Outstanding before any production adoption

- Audit active n8n writers, all application paths and external/non-FK references to UUIDs (logs, citations, jobs), and verify live function/trigger/column definitions against the exact reviewed deployment.
- Independently test real PostgreSQL/pgvector, concurrent save versus update, table lock contention and rollback in a restored isolated database with representative scale; verify current worker and citation behavior.
- Separate association-wide atomic repair and writer coordination remain mandatory. This row-level fence does not prevent writer interleavings across multiple HTML requests, parent updates, insertions or deletes.
- No activation, historical reembedding or content deletion without separate production review, fresh backup/restore validation and explicit authorization.
