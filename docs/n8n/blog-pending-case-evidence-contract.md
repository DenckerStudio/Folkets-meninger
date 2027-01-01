# Official pending-case evidence (discovery only)

The existing official event workflow handles votes and hearings. Its historical
event locks, daily caps and same-case cooldown remain unchanged. Do not feed
an unfinished case into either branch as a fake vote/hearing.

Protected `POST /api/ops/blog/pending-case-evidence` uses the existing
`x-cron-secret` and accepts exactly `{"caseId":"200610"}`. This is a **read-only**
follow-up to `POST /api/ops/blog/official-opportunities`. Select a candidate for
editorial review, then verify its live official case status and original
proposition/representative proposal. An unavailable document or changed case
status is not permission to generate from cached material.

Evidence responses use `mode: editorial_discovery_only`, `autoGenerate: false`,
a stable `candidateEventKey: sak-forklart:<caseId>`, exact official reference and
bounded document excerpt with a truncation flag. The registered update date
comes from our case cache; the independently fetched official source confirms
the pending status, not that date. The CMS comparison includes complete bounded
published/active/expired lists and checks linked case ID, exact event key,
official citation URL, document reference and exact title. Lifecycle counts
distinguish recent/older published, active draft, expired, rejected and unknown.
A missing match is **not proof of thematic novelty**; the result is
`editorial_fact_check`, not a qualified draft or a publishing permission.

Before introducing any separate pending-case draft flow, require editorial
review, existing daily caps, event and recent same-case locks (including from
other flows), a repeated current CMS check, and source-supported text. Retain
manual CMS publication approval. Existing approved/expired/rejected content
must not be duplicated or restored automatically. This endpoint does none of
those actions and invokes no AI.

Errors use 404 for no pending cached case, 409 for stale/mismatched source
identity or status, 502 for inaccessible official data, and 503 for incomplete
case-cache or CMS coverage. Fail closed; never force or override a lock.
