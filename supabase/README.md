# Supabase migrations and schema runbook

Supabase backs auth-adjacent user state, anonymous voting receipts, hearing
comments, notifications, Stortinget issue caches, AI summary data, and document
RAG tables. Forum tables/RPCs were removed in
`20260810120000_remove_forum_and_activity_visibility.sql` (no data export).
Users may opt in to public activity via `users.activity_visibility`.

## Local / test environments

| Environment | URL | How to use |
|-------------|-----|------------|
| Test (self-hosted) | `https://supabase.heyklever.app` | `npm run env:test` → writes `.env.local` from `.env.test` |
| Local Docker | `http://127.0.0.1:54321` | `npm run supabase:start`, then copy keys from `npm run supabase:status` into `.env.local` |

`supabase/config.toml` enables the Supabase CLI against this repo's migrations.
Docker is required for `supabase start`. CI and Playwright use the heyklever
test instance via `.env.test` / workflow env (anon key only).

```bash
# Point the app at the heyklever test Supabase
npm run env:test
npm run dev

# Or run a full local stack (Docker required)
npm run supabase:start
npm run supabase:status
```

Set `SUPABASE_SERVICE_ROLE_KEY` separately for server RPCs (voting, admin). It
is never committed.

### Vercel (production / preview)

Vercel cannot reach `127.0.0.1` — use the self-hosted heyklever instance
(`https://supabase.heyklever.app`), same as `.env.test`.

```bash
# One-time: create https://vercel.com/account/tokens
export VERCEL_TOKEN=...
export HEYKLEVER_SUPABASE_SERVICE_ROLE_KEY=...   # heyklever service role (server-only)
npm run vercel:env:supabase
```

This upserts `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
optionally `SUPABASE_SERVICE_ROLE_KEY` on project `folkets-inspill` for
production, preview, and development. Redeploy after syncing.

Dry run: `npm run vercel:env:supabase -- --dry-run`

## Applying migrations

Run migrations against your Supabase project:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

Against local Docker:

```bash
npx supabase db reset
```

Or paste `supabase/migrations/*.sql` into the Supabase SQL editor.

## Auth e-post (GoTrue / 6-sifret OTP)

Norske maler for innlogging med e-postkode, bekreftelse, passordtilbakestilling,
e-postendring og reautentisering ligger i [`templates/auth/`](templates/auth/).
`config.toml` peker `content_path` til HTML-filene for lokal CLI.

**Produksjon (`supabase-folkets` / GoTrue v2.186.0):** fm-web serverer HTML på
`/gotrue-mailer-templates/*.html` etter deploy til `main`. Auth må få
`GOTRUE_MAILER_TEMPLATES_*` satt til **http(s)-URL-er** til disse (ikke inline HTML).
Coolify Expert setter emne + URL og restarter auth — se
[`templates/auth/README.md`](templates/auth/README.md) og
`node scripts/print-gotrue-mailer-env.mjs 'http://<fm-web-internal>:3000'`.

## Migration index

| Domain | Migrations | Main objects |
|--------|------------|--------------|
| Anonymous voting (legacy) | `20260528000001_anonymous_voting.sql`, `20260528000002_vote_schema_repair.sql`, `20260618120000_sak_voting_status.sql` | `citizen_votes`, `user_vote_receipts`, `cast_vote`, vote aggregate RPCs — read-only for historical alignment |
| Issue stances | `20260907120000_issue_stances.sql` | `issue_stances`, `set_issue_stance`, `get_user_stance_*` RPCs |
| Notifications | `20260528000003_notifications.sql`, `20260906180000_notification_channel_defaults.sql` | `notification_preferences`, `notification_category_subscriptions`, `notifications` |
| Stemme+ subscription | `20260906200000_stemme_plus_subscription.sql`, `20260906210000_stemme_plus_admin_grant.sql`, `20261003190000_stemme_plus_byok_chat.sql`, `20261003210000_chat_session_byok_and_tier.sql` | `users.subscription_tier`, admin grant RPCs, encrypted `user_llm_credentials`, owner RLS for chat/BYOK load, lexical chat RAG RPCs, Stripe webhook idempotency |
| AI summaries | `20260528120000_issue_ai_summaries.sql`, `20260529120000_simplify_issue_ai_summaries.sql`, `20260823210000_n8n_ai_summary_rich_context.sql`, `20261003160000_n8n_pipeline_ops.sql` | `issue_ai_summaries`, `n8n_get_issue_ai_summary_context`, thin-summary refresh in `n8n_list_issues_missing_ai_summary`, `n8n_ops_events`, `n8n_pipeline_health` |
| Auth/user sync + hearings comments | `20260529150000_users_auth_sync.sql`, `20260601120000_forum_public_identity.sql` | `users`, `ensure_public_user`, `user_has_forum_identity`, `hearing_comments`, `create_hearing_comment` |
| Forum base/features | `20260530120000_forum_enhancements.sql`, `20260531120000_production_readiness.sql`, `20260531140000_forum_prompts_dedupe.sql` | forum threads/replies/likes/prompts and production indexes |
| Forum reports/sources | `20260602120000_forum_reports_enhance.sql`, `20260602130000_forum_trusted_sources.sql` | `forum_reports`, `forum_trusted_sources` |
| Forum profiles/points/moderation | `20260614130000_forum_profiles_points_ai_sources.sql`, `20260614160000_harden_forum_points_moderation.sql`, `20260614170000_public_user_display_grants.sql` | public profile fields, point ledgers, moderation RPCs/grants |
| Forum sak-RAG prompts | `20260621120000_forum_sak_rag_prompts.sql` | `forum_prompts.generation_metadata`, `forum_research_clusters.source_type`, `get_sak_prompt_coverage` |
| Marketing feedback | `20260806140000_site_feedback.sql` | `site_feedback` (public “Gi innspill” form; service-role writes only) |
| Appens fremtid | `20261003163035_app_suggestions.sql`, `20261003175506_app_suggestions_admin.sql`, `20261003200000_appens_fremtid.sql` | `app_suggestions` (title/category/audience/voting), `app_suggestion_votes`, `app_changelog_entries`, `app_roadmap_items`, create/list/vote/changelog/roadmap RPCs |
| Stortinget sak metadata | `20260616120000_stortinget_issue_sak_kind.sql`, `20260618140000_stortinget_issues_category.sql`, `20260702160000_backfill_ferdigbehandlet_from_detail.sql` | `sak_kind`, `henvisning`, `dokumentgruppe`, `category`, `ferdigbehandlet` repair |
| Sak documents/RAG | `20260617120000_sak_documents_rag.sql`, `20260807112603_document_chunks_storage_efficiency.sql` | `stortinget_issue_documents`, `document_chunks`, `chunks_status`, `match_issue_document_chunks`, reclaim helpers |
| Direct-democracy polls | `20260819210000_direct_democracy_polls.sql`, `20260821130000_system_poll_reels.sql`, `20261003180000_system_poll_source_packaging.sql` | `norway_counties`, `polls` (`stortinget`/`citizen`/`system`), `poll_votes`, `poll_vote_receipts`, `citizen_initiatives`, `citizen_initiative_endorsements`, Ja/Nei/Blank RPCs, system Reels drafts from RAG / AI-sammendrag / metadata |
| App RBAC | `20260821120000_app_rbac_user_roles.sql` | `app_roles`, `user_roles`, `is_admin()`, `grant_app_role_by_email`, `revoke_app_role_by_email` |
| Knowledge + motforslag (legacy) | `20260822120000_knowledge_and_counter_proposals.sql` | `user_knowledge_quiz_passes`, `user_document_reads`, `user_badges`, and the retired `counter_proposals` / `counter_proposal_endorsements` tables (rows migrated forward by `20261012140000_opinion_innspill.sql`) |
| Folkets meninger | `20260907223000_citizen_opinions.sql`, `20260908120000_citizen_opinion_points.sql`, `20260908153000_blank_stance_optional_body.sql`, `20260908170000_create_opinion_for_imot_only.sql`, `20260908181000_repair_opinion_rpcs.sql` | `citizen_opinions`, `citizen_opinion_replies`, `points` (min. 3 For/Imot-kulepunkter), create For/Imot only, Blank replies without begrunnelse, `create_citizen_opinion`, `create_citizen_opinion_reply` |
| Opinion-innspill | `20261012140000_opinion_innspill.sql` | `opinion_innspill`, `opinion_innspill_endorsements`, `create_opinion_innspill`, `endorse_opinion_innspill`, `mark_opinion_innspill_packaged`, widened `report_content` (opinion + reply targets), and migration of legacy `counter_proposals` rows into `citizen_opinions` |

Citizen opinions are the dashboard home (`/dashboard/folkets-meninger`). Authors write For or Imot with at least 250 characters plus at least three For/Imot bullet points. Blank is only available when answering someone else's opinion, and requires no written reason. Replies require a stance plus at least 80 characters unless the stance is Blank.

If the SQL editor fails with `unterminated dollar-quoted string` near `$function$`, paste **`20260908181000_repair_opinion_rpcs.sql`** as one run. Coolify and some editors treat `$function` as a variable and cut the function body. These RPCs use `$$` quoting.

## Voting setup

1. Apply `20260528000001_anonymous_voting.sql` (requires `pgcrypto` in the `extensions` schema — standard on Supabase).
2. If voting fails with 500, ambiguous `cast_vote`, or legacy schema errors, run **`20260528000002_vote_schema_repair.sql`**.
3. **Vote encryption rollout (Coolify production)** — read before applying
   `20261017122000_vote_encryption_require_secret.sql` and
   `20261017140000_vote_encryption_legacy_decrypt.sql`:

   Receipts are encrypted in Postgres only:

   `encrypt_vote_choice` → `pgp_sym_encrypt(choice, hex(sha256(user_id || pepper)))`.

   Pepper is resolved as `coalesce(app_settings.vote_encryption_secret, GUC
   app.vote_encryption_secret, hardcoded fallback inside vote_encryption_key)`.
   There is **no** app-side pepper. If `vote_encryption_secret` is missing, the
   fallback string is whatever is **in the live function body** (repo default:
   `folkets-meninger-dev-pepper-change-in-production`; older hosted DBs used
   `folkets-stemme-dev-pepper-change-in-production`). Testing decrypt with the
   wrong fallback looks like “receipts are broken”.

   **Safe order**

   1. Run `scripts/vote-encryption-diagnostics.sql` (receipt counts + function def).
   2. Generate a new production secret (≥32 bytes), e.g. `openssl rand -hex 32`.
      Store in your secrets manager; do not commit or paste in chat.
   3. Insert the primary secret (service role / postgres on DB):

      ```sql
      INSERT INTO private.app_settings (key, value)
      VALUES ('vote_encryption_secret', '<paste-generated-secret-here>')
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      ```

   4. If `user_vote_receipts` / `poll_vote_receipts` already have rows, copy the
      **exact** third `coalesce` literal from `pg_get_functiondef('public.vote_encryption_key(uuid)')`
      into legacy storage (one-time, for decrypt-only):

      ```sql
      INSERT INTO private.app_settings (key, value)
      VALUES ('vote_encryption_legacy_pepper', '<exact-old-fallback-from-step-1>')
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
      ```

   5. Verify decrypt on a few rows via `get_user_vote_on_issue` / poll receipt RPC
      **before** applying `20261017122000` (optional if still on old function).
   6. Apply migrations `20261017122000` then `20261017140000`. New votes/poll
      ballots use only `vote_encryption_secret`; decrypt tries primary, GUC, then
      `vote_encryption_legacy_pepper`.
   7. Re-run diagnostics; confirm new `cast_poll_vote` works and legacy receipts
      still decrypt.

   Applying `20261017122000` **before** step 3 makes every new
   `encrypt_vote_choice` fail until a secret exists. Existing receipts encrypted
   with the old fallback **cannot** be read with the new secret unless
   `vote_encryption_legacy_pepper` is set (step 4).

4. Ensure `SUPABASE_SERVICE_ROLE_KEY` is set in the Next.js app (server-only).

### Architecture

| Table | Purpose |
|-------|---------|
| `citizen_votes` | Anonymous ballots (`issue_id` + `choice` only) |
| `user_vote_receipts` | One row per user per issue; `choice` stored as `pgp_sym_encrypt` |
| `stortinget_issues` | Issue title/summary cache |

Aggregates are exposed via `get_issue_vote_totals` / `get_vote_totals_batch`. Direct reads on `citizen_votes` are denied by RLS.

### Voting closure rules

`20260618120000_sak_voting_status.sql` adds `ferdigbehandlet` and
`voting_closes_at` to `stortinget_issues` and updates `cast_vote` so closed saker
cannot receive new ballots. A vote is rejected when any of these are true:

- `stortinget_issues.status = 'closed'`
- `stortinget_issues.ferdigbehandlet IS TRUE`
- `stortinget_issues.voting_closes_at <= now()`

The Next.js API mirrors this in `app/api/vote/route.ts` so users receive a 403
before the RPC, but the RPC is the final enforcement point.

`voting_closes_at` is derived by `lib/sak-voting-window.ts` from Stortinget
saksgang events (`VOT`, `VEDTAK`, `BEHS`, and related treatment event IDs).
If all such event dates are in the past, the window is closed (do not treat
“no future VOT” as still open). Repair stale status/deadline data with:

```bash
npx tsx scripts/backfill-sak-status.ts --pending-only --concurrency 8
```

### Advisory polls (Ja/Nei/Blank)

`20260819210000_direct_democracy_polls.sql` adds Ja/Nei/Blank polls (including
legacy `citizen_initiatives` tables — no longer exposed in the Next.js app).
`20260821130000_system_poll_reels.sql` adds `track=system` (Reels) with
`generation_metadata` and draft → publish RPCs.

| Table | Purpose |
|-------|---------|
| `polls` | `stortinget`, `citizen`, or `system` track; public when `status` is `open` or `closed` |
| `poll_votes` | Anonymous ballots (`ja`/`nei`/`blank` + optional verified `fylke_code`) |
| `poll_vote_receipts` | One encrypted receipt per user per poll |
| `citizen_initiatives` | Legacy borgerinitiativ schema (retained in DB; app routes removed) |
| `norway_counties` | 15 fylker after the 2024 reform |

System Reels are AI-generated ja/nei/blank questions. n8n inserts drafts via
`create_system_poll_draft`; admins publish with `publish_poll` or archive with
`archive_poll`. The app calls those RPCs (`lib/polls/service.ts`); a service-role
row update is only a documented fallback when PostgREST returns PGRST202
(schema cache miss). Do not call `ensure_stortinget_poll` for AI drafts (it opens the
poll immediately). `20261003180000_system_poll_source_packaging.sql` widens
the candidate queue to RAG, AI-sammendrag, or sak-metadata. Coverage helpers:
`get_sak_poll_coverage()`, `get_sak_poll_candidates()`.

Fylke is attached only when `users.fylke_verified` is true.
`apply_verified_fylke_claim` is service-role only and not wired in the app.
Do not seed mock polls; empty UI is the honest launch state.

## Stortinget issue cache

`stortinget_issues` is both the list cache and the anchor table for votes,
summaries, forum prompts, documents, and government stats.

| Column | Source / purpose |
|--------|------------------|
| `status`, `ferdigbehandlet`, `voting_closes_at` | Voting lifecycle and UI labels |
| `sak_kind` | App-friendly type, currently `lovforslag` or `representantforslag` |
| `henvisning`, `dokumentgruppe` | Stortinget metadata used in labels and filtering |
| `category` | Denormalized emne/category for list queries |
| `detail_json` | Cached Stortinget detail payload |
| `ai_summary_source_*` | Source context/hash used by n8n AI summary generation |

`lib/sak-status.ts` is the central resolver for "Under behandling" vs
"Ferdigbehandlet". Do not trust one Stortinget field alone: list exports can keep
`status = 1` after treatment is finished, while cached details or
`innstilling_id`/`innstilling_kode` may already show completion. Current list and
sync paths merge:

1. `detail_json.ferdigbehandlet` when available.
2. The denormalized `stortinget_issues.ferdigbehandlet` column.
3. Fresh list `status`, plus list `innstilling_*` completion hints.
4. Existing cached `status` as a fallback.

`lib/stortinget-saker-cache.ts` owns list reads. It uses a 30-minute in-memory
cache, a 30-minute `unstable_cache` wrapper around the DB list, and a 6-hour DB
freshness threshold before falling back to live Stortinget data. During
`next build` (`NEXT_PHASE=phase-production-build`) `getSakerWithCache()` returns
an empty list instead of calling Supabase or Stortinget, so pages must tolerate an
empty sak list at build time.

`lib/stortinget-detail-cache.ts` owns per-sak detail refreshes. Detail JSON is
fresh for 24 hours. Full refreshes update `detail_json`, treatment state,
`voting_closes_at`, AI summary source context, and document ingest triggers.
`refreshSakStatusOnly()` updates status metadata only and is what
`scripts/backfill-sak-status.ts` uses for bulk repair.

Cron sync (`GET /api/cron/sync-issues`) calls `syncStortingetIssuesToDb()`, reads
the live list with `fetchRawSakerFromStortinget()`, filters to `isDebattSak()`,
enriches DB overlays/vote totals, and then upserts changed rows. It also refreshes
details for new or missing-summary issues and sweeps up to 10 stale pending
details. The response contains `upserted`, `total`, `newIssueIds`,
`aiSummaryTriggered`, and `detailsRefreshed`.

Use the SQL migration `20260702160000_backfill_ferdigbehandlet_from_detail.sql`
only for historical drift where `detail_json.ferdigbehandlet` and the
denormalized column disagree. Use the status backfill script when live Stortinget
detail data should refresh status/deadline metadata:

```bash
npx tsx scripts/backfill-sak-status.ts --pending-only --concurrency 8
```

## Hearings (høring comments)

Høring metadata is not stored in Postgres. The app reads live Stortinget data via
`lib/stortinget-horinger.ts` and the `/api/horinger` read proxy. Local user
comments are stored separately in `hearing_comments` and are keyed by
`stortinget_hearing_id` text, not by a local `hearings` table.

| Object | Purpose |
|--------|---------|
| `hearing_comments` | Public app comments for a Stortinget hearing id |
| `hearing_comments_select` | RLS policy allowing public reads |
| `create_hearing_comment(uuid, text, text)` | Service-role write RPC used by `POST /api/hearings` |

`create_hearing_comment` calls `ensure_public_user`, requires
`user_has_forum_identity`, trims bodies, and accepts 1-10000 characters. These
comments are not official submissions to Stortinget; the detail page labels them
as public app comments. They also do not use forum thread/reply moderation or
forum point triggers.

### Sak treatment status precedence

Status labels and voting availability are intentionally resolved from multiple
Stortinget sources because the list export can keep `status = 1` after a sak is
finished. `lib/sak-status.ts` applies this order:

1. Use `detail_json.ferdigbehandlet` when it is boolean; otherwise use the
   denormalized `stortinget_issues.ferdigbehandlet` column.
2. Combine that boolean with the freshest numeric Stortinget status available.
   List-export status wins over stale `detail_json.status` on list pages.
3. If no boolean is available, infer a finished sak from list `innstilling`
   fields (`innstilling_id > 0` and `innstilling_kode` 1 or 2).
4. Fall back to cached `status`; unknown status is treated as closed.

`lib/stortinget-saker-cache.ts` overlays live list-export status through
`applyLiveListExportStatuses()` when API refreshes are allowed, then persists
rows with `persistSakerListToDb()`. If the DB column drifts from cached detail
JSON, apply `20260702160000_backfill_ferdigbehandlet_from_detail.sql` or rerun:

```bash
npx tsx scripts/backfill-sak-status.ts --pending-only --concurrency 8
```

Treatment status is intentionally resolved from more than one source. The
application uses `lib/sak-status.ts` so `detail_json.ferdigbehandlet` wins over a
stale denormalized `ferdigbehandlet` column, fresh list-export numeric status can
override stale `detail_json.status`, and list `innstilling_id`/`innstilling_kode`
can imply a finished sak when Stortinget leaves list `status=1`.

If `stortinget_issues.ferdigbehandlet` drifts from cached detail data, apply
`20260702160000_backfill_ferdigbehandlet_from_detail.sql` or run:

```bash
npx tsx scripts/backfill-sak-status.ts --pending-only --concurrency 8
```

## Forum schema

Forum writes go through RPCs rather than direct client inserts.

| Object | Purpose |
|--------|---------|
| `create_forum_thread` / `create_forum_reply` | Validate identity, length, moderation, and official replies before insert |
| `forum_moderation_check` | DB-side regex moderation for hate, discrimination, sexual content, violence, and spam |
| `forum_reports` | One report per user/target; categories: `spam`, `harassment`, `misinformation`, `other` |
| `forum_trusted_sources` | Approved/pending/rejected domains for n8n forum reel source routing |
| `user_points_balances` / `user_points_ledger` | Public point balance and private per-user ledger |

Human forum authors must have `first_name` and `last_name` of at least two
characters. `ensure_public_user` syncs missing profile rows from Supabase Auth,
and `user_has_forum_identity` gates human thread/reply RPCs. System threads can
set `is_system_thread = true` and bypass the human identity requirement.

## Hearing comments

`20260601120000_forum_public_identity.sql` also defines local comments for
Stortinget hearings. There is no local hearings table; comments are keyed by the
Stortinget export id.

| Object | Purpose |
|--------|---------|
| `hearing_comments` | Public local comments for `/dashboard/horinger/<id>` |
| `hearing_comments_select` | RLS policy that allows public reads |
| `create_hearing_comment` | Service-role RPC used by `POST /api/hearings` |

`create_hearing_comment(p_user_id, p_stortinget_hearing_id, p_body)` calls
`ensure_public_user`, requires `user_has_forum_identity`, trims body text, allows
1-10000 characters, and rejects empty hearing ids. The Next.js route creates
mention notifications for `@name` matches after the RPC succeeds.

These comments are Folkets Meninger discussion entries only. They are not
submitted to Stortinget; the høring detail page links users to Stortinget for
official submissions.

Point triggers award:

| Event | Points |
|-------|--------|
| Approved human thread created | +10 |
| Approved reply created | +5 |
| Like given | +1 |
| Like received by another author | +2 |
| Vote receipt inserted | +3 |

Admin pages use `lib/admin/gate.ts`, which reads `public.user_roles` (`role =
'admin'`). `is_admin()` is the SQL helper. Env allowlists (`ADMIN_EMAILS` /
`FORUM_ADMIN_EMAILS`) are removed.

Bootstrap the first admin in the SQL editor (service role / postgres):

```sql
SELECT public.grant_app_role_by_email('you@example.com', 'admin', NULL);
```

Further grant/revoke: `/dashboard/admin/reels` or the same RPCs. JWT
`app_metadata.role` is synced for compatibility; `user_roles` is the source of
truth.

### Stemme+ (supporter tier)

Tier lives on `users.subscription_tier` (`free` | `stemme_plus`). Price is 59 kr/mnd.
Self-serve Stripe Checkout is wired (`/api/stemme-plus/checkout`, webhook
`/api/webhooks/stripe`) but stays honestly unconfigured until
`STRIPE_SECRET_KEY` + `STRIPE_STEMME_PLUS_PRICE_ID` exist. Grant for testing:

```sql
SELECT public.grant_stemme_plus_by_email('supporter@example.com', NULL);
-- Revoke: SELECT public.revoke_stemme_plus_by_email('supporter@example.com');
```

Or use `/dashboard/admin/stemme-plus` (also still available on admin Reels).
Benefits: profile badge, richer digest, realtime/smarter alerts, and BYOK AI-chat
from the dashboard orb overlay (`lib/stemme-plus/gates.ts`; `/dashboard/chat`
only deep-links the panel).

User LLM keys are AES-256-GCM encrypted in `user_llm_credentials`. The owning
authenticated user can SELECT/INSERT/UPDATE/DELETE their own ciphertext
(`20261003210000_chat_session_byok_and_tier.sql`); decrypt stays server-side
with `BYOK_ENCRYPTION_KEY`. Overlay chat, `/api/stemme-plus/status`, min-side
badge, and notification prefs read the caller's `users.subscription_tier`
(and status/period end) through the request session — not the service role.
`has_stripe_customer` is the same session SELECT on `users.stripe_customer_id`
when that column is visible to the caller; do not GRANT it globally (the
public display policy is `USING (true)`). Cron/admin cross-user lookups still
use service role.

Overlay chat RAG (`retrieveSakContext` / `listMatchingSaker`) reads
`stortinget_issues`, `document_chunks` (`document_id, chunk_index, content`
only) and `issue_ai_summaries` with the logged-in request session, falling
back to the anon key. It never selects embedding columns and does not use
the service-role-only lexical RPCs. The orb panel action `Hent sakskontekst`
(`POST /api/chat/sak-context`) reuses that path and does not call an LLM.

Deploy `BYOK_ENCRYPTION_KEY` on Coolify/Vercel (never commit the value). Generate
a 64-hex AES-256 key with `openssl rand -hex 32`, or use a passphrase (scrypt).
Until the env is set, key storage stays disabled and the chat overlay reports
that the key is missing. Stripe Checkout stays honestly unconfigured until
Vercel Marketplace → Stripe supplies `STRIPE_SECRET_KEY` +
`STRIPE_STEMME_PLUS_PRICE_ID` — do not invent a store or mock checkout.

### Hearing comments

Høringer themselves are not stored locally; pages fetch
`data.stortinget.no/eksport/horinger?format=json` through
`lib/stortinget-horinger.ts`. Local user input is stored in
`hearing_comments`, keyed by the Stortinget hearing id string.

`POST /api/hearings` uses `create_hearing_comment(p_user_id,
p_stortinget_hearing_id, p_body)` with the service role. The RPC calls
`ensure_public_user`, requires `user_has_forum_identity`, and enforces body
length 1-10000 characters. Reads are public through the
`hearing_comments_select` policy.

## Notifications

`20260528000003_notifications.sql` creates:

- `notification_preferences`: per-user email enablement and frequency by channel
  (`forum`, `mentions`, `categories` by default).
- `notification_category_subscriptions`: "hjertesaker" category subscriptions.
- `notifications`: in-app inbox rows with optional email delivery metadata.

Users can read/update their own preferences and inbox rows through RLS. Inserts
are server-side (`service_role`) via `lib/notifications.ts`. Digest delivery is
handled by `GET /api/cron/digest?frequency=daily|weekly` and needs SMTP env vars
from `.env.example`.

## Document ingest and RAG

`20260614130000_forum_profiles_points_ai_sources.sql` introduces
`stortinget_issue_documents`; `20260617120000_sak_documents_rag.sql` adds cached
HTML/text fields, `document_chunks`, pgvector, and `match_issue_document_chunks_v2`.
`20260807112603_document_chunks_storage_efficiency.sql` adds `chunks_status`,
reclaims cached `content_html`, and clears `content_full_text` once chunks exist.

App-side flow (storage-efficient):

1. `lib/stortinget-detail-cache.ts` fetches or reads a sak detail.
2. `lib/stortinget-document-ingest.ts` parses document references and fetches
   viewable publication HTML from Stortinget.
3. Ready documents store a short `text_excerpt` only (no HTML cache). Text is
   chunked into `document_chunks` (`embedding_v2_status = 'pending'`), then
   `content_full_text` / `content_html` are cleared so chunk text is the single copy.
4. `triggerEmbeddingV2Queue` nudges the v2 backfill lane when new chunks are created.
5. `scripts/backfill-embedding-v2.ts` (Coolify one-off) fills `embedding_v2` (bge-m3 / 1024),
   sets `embedding_v2_status = ready`, updates `chunks_status`, and reclaims document bodies.
6. Document viewer (`/api/sak/[id]/documents/[docId]/content`) fetches HTML live
   from Stortinget when no legacy `content_html` cache exists.

The sak impact calculator (`POST /api/sak/[id]/impact`) reads `document_chunks.content`
(never the `embedding` column) plus `issue_ai_summaries` and only surfaces kroner
amounts that appear in those sources.

**Egress:** List/sync/overlay queries must not select full `detail_json`.
Use denormalized columns + live list overlays. n8n AI-summary SQL projects a
trimmed detail context instead of the full JSON blob.

**Important:** n8n is not a vector store. RAG requires embeddings in Postgres
(`match_issue_document_chunks_v2`). Moving chunk *blobs* into n8n would break
similarity search.

**Docling ingest (20261022103000):** Requires `stortinget_hearings` (#178) and
`document_chunks.embedding_v2` (#179) — fails at migration start with a clear message if
missing. n8n calls `n8n_upsert_docling_document` with markdown + pre-chunked rows
(`md-sections-v1`). Empty `p_chunks` → error (no wipe). Omitted doc fields are preserved.
`content_hash` = `documentContentHash` in `lib/document-chunking.ts`. Omitted `chunker` keeps the
stored value for `{status:'unchanged'}` and writes (no default-to-v1 loop); first insert defaults
to `md-sections-v1`. Hearing chunks keep
`issue_id` NULL; sak link lives in `metadata`. Re-ingest keeps legacy embeddings until
chunk text changes. **embedding_v2 backfill:** `list_chunks_missing_v2`,
`save_embeddings_v2(rows, model, force?)` → `{saved, failed, skipped}`; poison rows via
`embedding_v2_status` / `embedding_v2_attempts`. Eval: `match_document_chunks_v2`
(service_role only).

If the DB hits `exceed_db_size_quota`, reclaim with:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/reclaim-document-storage.sql
# or: select * from public.reclaim_document_body_storage();
```

Backfill recent cached saker:

```bash
npx tsx scripts/backfill-sak-documents.ts 10
```
