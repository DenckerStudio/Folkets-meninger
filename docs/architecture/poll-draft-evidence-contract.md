# Future poll draft evidence contract — review only

**Status:** review-only contract, bounded official case scope adapter and synthetic tests. No route, workflow, model, production publication gate, schema migration, DB write, or vote/quiz behavior is activated. This is distinct from the knowledge-gate prototype: it qualifies the background text and the question **before** editorial publication, not a citizen's understanding or answer.

## Observed gap

Four old publicly accessible poll detail pages had one generic external source each, while their archived summaries mixed current-rule statements, party proposals and media coverage. One pension summary also included unrelated health-policy statements; one support summary included detached numbered references and truncated text. This is a traceability/scope finding, not a determination that every statement is false.

The existing public code explains how this can happen:
- `lib/admin/research/topic-sak-poll.ts` (buildResearchTopicNeutralSummary) flattens current rules, party proposals and a few media headlines/summaries, then cuts by character length. buildResearchTopicPollSourceUrls picks an official case link for non-dedicated topics and only the first publishable research source.
- `lib/polls/threshold/draft.ts` appends debate labels and truncates by character length as well. A generic source link cannot verify every claim.
- The current public input validation/ingress guards are useful but do not, on their own, establish claim-by-claim coverage of the final question, scope and status.

## Proposed evidence envelope

The draft candidate is untrusted. The future source adapter separately supplies verified sources, with exact official Stortinget case ID, canonical document/article source identity, canonical HTTPS URL, original text hash, truthful publication/retrieval/verification time, expiry, status, and independently verified **exact case** relation. Only official case metadata may lack a publication timestamp; in that case it is explicitly null and the displayed date is identified as retrieval, not publication. The contract does not accept a model's self-declared verification as trust: adapter and reviewer credentials must eventually be bound server-side.

- Question: one clear question and evidence offsets/quote from the exact official case source.
- Each claim: ID, role (scope/context/for/against), official fact or attributed media report, explicit source status (case/current rule/proposal/recommendation/adopted/rejected/question/response/reported), exact source ID plus full-text SHA-256 and verbatim offset/quote and locator. Offsets are JS string indices into the exact canonical text. A media report cannot support an official factual claim; media text is expressly attributed.
- Evidence: official case URL and official source identity must match the numeric case ID exactly; other official documents/statements need verified case relation and approved official host. Media report requires separately verified article identity/canonical URL, not a generic news home page. No detached [18] references or raw URLs in generated prose.
- Coverage: scope must be supported by the exact official case; a case title or metadata alone cannot count as an argument for either side. Both sides must have grounded relevance. If evidence is insufficient, do not produce a publishable draft or invent an opposing assertion. Every provided source must actually be used.
- Rendering: derive the neutral summary deterministically from the approved structured claims in order; label status, role, attribution and publication date (or explicitly labelled retrieval date for undated official case metadata). Canonical public source list equals the exact used source list (question followed by claim references, stable deduplication). Any extra free text or detached/omitted source fails. The future UI should render each claim's actual linked citation, not treat a global source list as proof of every assertion.
- Freshness: provisional review-only limit of seven days since verification, and an explicit earlier source expiry when relevant. Source chronology must be valid. Decide actual freshness policy before any rollout.

A successful syntax/quote/hash/coverage check is **not** factual entailment, neutrality, balanced coverage or relevance verification. The separate authenticated editor attestation must confirm every claim is entailed by its quoted evidence and relevant to the exact question, status/date/attribution, neutral wording, adequate coverage without fabricated balance, and complete canonical sources. A digest binds the whole question, ordered claims, exact source snapshots (including hashes), final display summary and source list. Any change requires fresh review; expired sources must be reverified. The function returns only a review digest/deadline, never a publication approval token, and makes no I/O calls.

## Existing entrypoints to cover in a future reviewed integration

| Entry point | Current role | Proposed gate (not activated) |
|---|---|---|
| `app/api/ops/polls/sak-drafts/route.ts` → `lib/polls/ops/sak-poll-draft.ts:createOpsSakPollDraft` | n8n draft ingress | Server adapter binds exact case and canonical sources; qualify structured draft before marking evidence-ready. Never auto-publish. |
| `lib/polls/threshold/draft.ts:buildPollThresholdDraftText` → `lib/polls/threshold/run.ts` | Existing eligible opinion/threshold-driven draft, writes draft only | Preserve social threshold; require independent evidence qualification, not popularity as evidence. |
| `lib/admin/research/topic-sak-poll.ts` | Research topic title/summary/source composition and dedicated theme link | Replace concatenation only after reviewed migration plan; no dedicated research-only topic can assert exact official case without verified binding. |
| `apps/admin/app/api/admin/polls/route.ts` | Admin draft edit/publication; prepares/normalizes text, then `publishPoll` or `publishPollWithPublicText` | Digest must match final **post-normalization** title, background and source list, not an earlier draft. Every edit invalidates prior review. |
| `apps/admin/app/api/admin/research/topics/[topicId]/sak-poll/route.ts` → `publishResearchTopicSakPoll` → `adminPublishStortingetPoll` | Direct admin research publish, updates dedicated topic linkage/text | Must share same final immutable-reviewed payload gate; cannot bypass the reviewed queue. |
| `components/sak/stortinget-poll-admin-section.tsx` → `lib/polls/stortinget-poll-admin-action.ts` → `publishStortingetPollForAdmin` → `ensureStortingetPoll` | Manual case admin create/update path | Same editor evidence checks and final digest. Avoid rewriting wording once voting has opened; historical questions/results remain unchanged. |
| `lib/polls/service.ts` status transition/RPC and service-role fallback | Actual publish/state change, including `publishPollWithPublicText` | Transactionally re-read and check status/version/evidence digest and attestation immediately before opening. Missing RPC/schema cache or service-role fallback must fail closed for newly gated drafts; no ungated path. |

## Integration prerequisites

1. Read-only official adapter must validate source identity, case membership, snapshot content and dates; no path/link guessed from a title, and no model-generated provenance.
2. Separate authorized rollout and schema review: restricted immutable evidence/attestation store, authenticated reviewer identity from trusted session, unique version/digest, audit trail and publication transaction. Candidate or client cannot self-approve.
3. Evaluate on held-out real official documents, independently hand-verified for relevance, status, date and factual support (separate from synthetic examples). No claim of 100% correctness. Review false-positive/abstention cases.
4. Human approval of first drafts and veto on insufficient coverage. Existing thresholds, historical records, vote privacy and quiz behavior unchanged. Only future draft versions may adopt the contract after explicit approval.
5. No chat model calls here. Later, chat/PDF/source rendering should carry an explicit provenance status for archived vs reviewed-source text; archived AI summaries must not be treated as current verified evidence or a knowledge-test answer. Existing historical canonical records remain intact.

All examples in the test are synthetic, no actual party positions, live sources or personal identities are fetched.

## Official case scope adapter (review only)

`lib/polls/official-case-evidence.ts` accepts a numeric ID chosen from an already verified official case list. It makes at most one bounded GET to the exact Stortinget case export, without credentials, redirects, cache writes or arbitrary destinations. It validates response status/type/size, returned case ID, known raw status and final-treatment flag, exact scope fields, and explicit publication references. Unknown or ambiguous input fails with a reason rather than silently creating evidence. The bounded UTF-8 canonical scope consists only of the exact official title, distinct short title and reference label; its hash and verification/retrieval timestamp are bound. The scope expires in 24 hours. The adapter does not derive substantive arguments from committee/decision fields or claim a date when none is supplied.

The official [case documentation](https://data.stortinget.no/dokumentasjon-og-hjelp/sak/) distinguishes committee treatment from final treatment and explicitly lists publication references. The [case list documentation](https://data.stortinget.no/no/dokumentasjon-og-hjelp/saker/) describes the last status-change date, not publication. Therefore even when a date such as a status update or response time exists, the official case source has `publishedAt: null`; only its verified retrieval date is rendered. The [publication index documentation](https://data.stortinget.no/dokumentasjon-og-hjelp/publikasjoner/) distinguishes publication date from availability or last revision. Related publications with missing export IDs remain unverified references; even a recorded export ID is not yet independently verified document content, a publication date or an argument citation. No reference URLs are followed. Future poll and blog generation may reuse this scope adapter only after the source qualification and editor-review integration is independently implemented and tested.
