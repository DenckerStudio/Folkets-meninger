# Separate pending-case editorial discovery (offline contract)

The existing official event workflow `rJXBtNFGpXFrqdsB`, current audited
version `6f60b669-c31e-453a-a076-51553843fbb2`, only builds candidates from
recently decided cases with an actual vote and active/planned hearings. The
pending-case route must not alter those two branches or pass pending cases
through their generated vote/hearing facts. A case under consideration is
neither a vote outcome nor a hearing.

This proposes a **read-only fallback** on the no-candidate branch. It does
not implement, activate or trigger a workflow. No Ollama call, blog draft,
logging as attempted/drafted, automatic recovery or publication is allowed.

## Exact node contract (preparation only)

1. Keep existing `Daily cap gate`, existing fetch/Build candidates and
   successful candidate branch unchanged. Only if the positively verified
   Build candidates result is `{no_candidates:true,reason:'none_eligible'}`
   can the separate branch be considered. Missing or failed fetches must retain
   the original warning/error path. Do not reinterpret empty/missing data as
   no eligible candidates.
2. Existing gate output supplies `force_event_key`, `oslo_date`,
   `drafted_today`, `attempts_today`, `blocked_keys`, `recent_sak_ids`.
   A read adapter adds `readAt` (ISO timestamp captured when the complete
   existing event-log response was read, not when a cached value is reused).
   Resolve the effective `maxDraftsPerDay` and `maxAttemptsPerDay` in the
   unchanged existing Blog settings, retaining its existing default 1/2 if
   absent. Pass these as explicit valid positive integers; malformed config
   holds. Never apply force or overwrite blocked/recent keys. Incomplete
   event-log response, stale (>60s) snapshot or gate returning no items holds
   the fallback. If necessary, repeat the unchanged read-only gate to get a
   fresh complete snapshot. No assumption of a new daily budget.
3. Protected POST `/api/ops/blog/official-opportunities` with existing secret
   binding; require HTTP 200 and full availability. Use
   `selectPendingEditorialFallback` with the actual no-candidate result,
   fresh gate, caps and returned opportunities. It selects at most one pending
   case on the existing ordered list; no model ranking, engagement/popularity,
   inferred disagreement or automatic retry. Exclude linked published or
   active or expired or rejected or unknown coverage. Exclude historical
   event key `sak-forklart:<id>` or `sak:<id>` or recent same-case IDs, even
   if no CMS link exists. Preserve all existing permanently blocked and
   temporarily locked keys; no clearing of historical locks. Cache last-updated
   is only a discovery window, not an official date.
4. If the selector returns `verify_evidence`, only the exact protected POST
   `/api/ops/blog/pending-case-evidence` body `{"caseId":"<selected-id>"}`
   is sent. Require HTTP 200. The authoritative endpoint separately verifies
   current official pending status, actual primary publication identity,
   reference and excerpt; its independent CMS lifecycle scans exact related
   IDs, event key, official source citations, references and titles. Any
   response error, mismatch, nonzero or unknown coverage holds; do not
   reinterpret a 409/502/503 as evidence. If needed, retry on next natural
   scheduled run, not by bypassing the gate.
5. Repeat the complete existing gate read directly before
   `verifyPendingEditorialFallback` (same local-day snapshot and fresh
   `readAt`; evidence no older than five minutes and newer than selection).
   The only successful result is a review-only case ID/key,
   `status:editorial_fact_check`, `autoGenerate:false` and
   `thematicCoverage:requires_editorial_review`. Return only that bounded
   metadata to review, not the raw excerpt, keys or workflow credentials.
   All other outcomes are holds. Do not run existing `Log blog event`,
   `GPU-kø port`, `Finalize draft`, CMS POST or any generator. Existing
   event log must not be polluted with review-only attempts. A future
   reviewed separate presentation of this result may link to the protected
   evidence interface; no private data or raw execution logs are required.

## Invariants and remaining blockers

- Existing gate is authoritative: permanent drafted/duplicate event locks,
  repeated content-failure locks, rolling infrastructure-failure lock,
  seven-day successful same-case cooldown, daily attempt/draft caps. The
  pure selector consumes the gate's results; it never computes a weaker
  history interpretation. No force, no overrides.
- Current shared log gate is a check, not an atomic reservation across
  concurrent producers. Before any new flow can create real drafts, a
  separately reviewed atomic reservation or shared serialized writer,
  repeated current CMS checks, exact event/same-case locks, factual and
  editorial review, and explicit local-model correctness tests are needed.
  An eventual generator must honor a truncated source excerpt boundary,
  avoid unsupported outcome/party/impact statements, and require manual
  CMS publication approval. A missing exact match is not thematic novelty.
- Offline code/testing here does not itself execute external HTTP requests.
  A later staged workflow adapter must be verified against the actual
  current version, node output shape, read completeness, time freshness,
  configured cap parsing, protected secret binding and execution-data
  retention settings. Plaintext key, full primary excerpt or private
  metadata must not be printed or stored in execution logs. Do not enable
  new production workflow on these unit results alone.

The real official case 200614 (Dokument 8:90 S (2026-2027)) previously passed
the protected source qualification and exact coverage scan. That proves an
available evidence path, not a ready article or an enduring theme gap. The
unit tests use synthetic excerpts and lifecycle/gate data; a review must
repeat the actual source check. Case 200610 must be held when its primary
source identity cannot be verified.
