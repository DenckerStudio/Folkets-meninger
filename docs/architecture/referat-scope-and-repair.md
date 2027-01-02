# Case-scoped transcript ingestion and historical repair

A complete Stortinget meeting may cover many cases, including related or jointly treated cases and voting sections. Replicating the whole transcript under every case adds redundant vectors and allows unrelated passages to be retrieved as evidence for a particular case.

The ingestion guard requires an official Stortinget reference with the same explicit transcript export ID in its URL. Debate scope requires a unique exact issue ID and agenda position; voting additionally requires the exact official debate date. Reception lists require a unique item matched by complete explicit case reference including session, not number-prefix or incidental mentions. A full meeting or malformed/unsupported reference is not sufficient case evidence. The original source reference is retained; no unrelated full transcript is used as case-specific RAG input. Non-transcript full-document ingestion remains unchanged.

The official case status-change date is not a document publication date and must not be represented as such. When no verified document publication timestamp is present, the chunk's publication timestamp remains unknown.

## Historical repair: not activated by this change

Existing ready rows are not automatically rewritten, deleted or re-embedded. Some historical records can contain unscoped meeting text despite a scoped source URL. Before repairing these, enumerate source references and stable case associations in a read-only dry run. Retrieve each official transcript once (bounded and pinned), verify exact case and agenda against official metadata, compute the prospective scoped text/chunk hashes and coverage, and separately review combined-case pointers and ambiguous/missing sections. A short pointer is not proof that the underlying joint debate is irrelevant; preserve explicit verified links to the correct shared section.

A repair should use versioned/hash-bound comparisons, preserve canonical source metadata, support rollback of affected rows, replace only verified scoped representations, and be idempotent with bounded batches. Preserve the full original official reference, existing evidence and public reading path; compare retrieval quality and critical case-attribution errors before and after. Do not schedule a global re-ingest or model change based on duplicated text alone.

Synthetic tests exercise wrong agenda, duplicate matches, missing/wrong case identity, generic full meeting, foreign host, mismatched export, malformed references, and prefix/session confusion. A bounded read-only public transcript smoke checked known exact agenda and voting scopes; official full text is not included in test fixtures.
