# Folkets Meninger — agent reference

Full agent-facing facts and rules (moved from repo-root `AGENTS.md`). The compact
index agents inject every run is [`AGENTS.md`](../../AGENTS.md) at the repo root.
Prefer short bullets here; co-located READMEs in [Documentation](#documentation).

## Hard rules (read first)

- **Merges to `main`:** work on a branch (`cursor/…`), open a PR. **GitHub Actions** CI must be
  green (ignore Vercel status). The bot that merges must have reviewed and approved the **same
  head SHA** it merges. Code is written by **Grok Build** / cloud agents; they open and update
  PRs by default, not merge `main`, unless they are explicitly the merging bot with the gates
  above met.
- **Chief of Staff** (from 2026-12-21: Folkets Dev, N8N Expert, and Coolify Expert merged into
  one role): code orchestration, self-hosted n8n, Coolify infrastructure (including DB
  migrations), and routine merges in this web repo after the merge gates above. **Friction**,
  **Pixel**, and **LOCAL-REVIEW** are paused (LOCAL-REVIEW disabled 2026-12-21 — false positives
  and missed production issues); none are required for merge.
- **Folkets Mobil** owns the mobile app and PWA; merges its own mobile PRs under the same merge
  gates without Chief of Staff approval.
- **Mathias** personally decides: money / Stripe going live, outgoing posts, irreversible
  deletes, opening services to the internet, and secrets. No force-push to `main`.
- **Migrations are never auto-applied.** Chief of Staff applies them manually (backup +
  dry-run + apply before merge approval). Never edit a migration that is already applied. Write
  a new one.
- **Never put secrets in code, commits, PR text, or logs** (keys, `CRON_SECRET`,
  BYOK keys, service-role key, Stripe secrets).
- **Hosting is Coolify.** Vercel is no longer used for hosting. Do not propose
  moving back to Vercel.

### Product UI

- **All copy and UI text is Norwegian bokmål.** Do not ship English UI strings.
  Do not mention BankID, MinID, or electronic ID verification anywhere in
  user-facing copy, roadmap, or marketing.
- **No AI labels in the UI** (Mathias decided 2026-10-06): do not show «AI»
  badges or typical AI icons. Use animated icons instead.

- Avoid user-visible mock/placeholder data. Use honest empty or "kommer snart" states.
- Prefer minimal, focused changes. Stage only intended files.

## Product and domain

- Name: **Folkets Meninger**. Canonical site: `https://www.folkets-meninger.no`
  (`DEFAULT_SITE_URL` in `lib/seo/metadata.ts`).
- **Folkets Stemme / folkets-stemme.no is retired.** Do not use it in new copy or
  URLs. Legacy identifiers can still hold the old name (e.g. the n8n credential
  «Folkets Stemme Self-hosted»). Leave them unless the task is renaming them.
- The paid tier keeps the name **Stemme+** (59 kr/mnd, `lib/stemme-plus/constants.ts`).
- Primary nav: Folkets meninger / Utforsk / Høringer / Appens fremtid. Landing after
  login and `/dashboard` is Utforsk (`/dashboard/utforsk`). Forum is removed.
- Auth: email/password and Google OAuth via Supabase Auth.

## Hosting and infrastructure

All on **Coolify, server `klever`**:

| Service | What |
|---------|------|
| `folkets-meninger:main-web` | Next.js 15 App Router (repo shorthand `fm-web`). **Auto-deploys from `main`.** |
| `fm-cms` | Payload CMS 3 at `cms.folkets-meninger.no`, from `cms/` in this repo (`infra/coolify/cms.md`). Uses its own `payload` schema in the same Postgres. |
| `supabase-folkets` | Self-hosted Supabase (Postgres + Auth + PostgREST), the production DB. |
| n8n, Ollama, SearXNG | Automation, local LLMs, and search for chat (`infra/searxng/`). |

- `infra/coolify/README.md` holds the older Alternativ C / forum-removal plan
  (historical; it still talks about hosted Supabase and Vercel env).
- **Legacy Vercel bits still in the repo**: `npm run vercel:env:supabase`
  (`scripts/sync-vercel-supabase-env.mjs`) and Vercel mentions in `.env.example`.
  Treat them as legacy. Do not build on them.

## Database rules (Supabase / Postgres)

- Schema lives in `supabase/migrations/`; repair snippets live in `supabase/hotfix/`.
  Both are applied **manually** by Chief of Staff (backup + dry-run + apply; not on agent
  command and not auto on merge).
- After the 2026-10-18/19 lockdown, **every new function, table, or view needs
  explicit privileges**:
  - `REVOKE ALL … FROM PUBLIC, anon, authenticated`, then `GRANT` only what's needed.
  - New tables: `ENABLE ROW LEVEL SECURITY`. No `USING (true)` / `WITH CHECK (true)`
    policies for `anon`/`authenticated`/`public`.
  - **`n8n_*` RPCs → `service_role` only** (n8n's credential uses the service-role key).
  - Never grant `anon` (or `authenticated`) anything on the `payload` schema; it belongs to `fm-cms` only.
- **User-bound `SECURITY DEFINER` RPCs** must bind the caller: use `auth.uid()` or
  `PERFORM assert_rpc_caller_is_user(p_user_id)`. Admin RPCs use
  `require_admin_user_id(...)`. **Never trust `p_user_id` / `p_admin_user_id` from a
  client.** The app calls these RPCs server-side with **`service_role`**, passing the
  session user's id after it has checked auth (`requireAdmin()` for admin routes).
- The browser client must not `.rpc()` user-bound or admin RPCs. The only exception
  is `get_public_user_displays` (names only).
- **CI must be green** (`.github/workflows/ci.yml`):
  - `lint-and-build`: `npm run lint` + `npm run build`
  - `db-security`: `scripts/run-prod-like-db-security.sh` (prod-like chain; uses
    `supabase/tests/security-guard.sql` and its allowlist, see `docs/security-allowlist.md`)
  - `migration-sql-lint`: `scripts/check-migrations.mjs` on changed migrations
    (REVOKE pattern, RLS, open policies)
  - Locally: `scripts/run-local-db-security.sh` / `scripts/run-prod-like-db-security.sh`.
- Prod is **half-migrated**. `run-prod-like-db-security.sh` skips `20261018140000`,
  `…150000`, and `…160000` and defers `20261020120000`–`20261020130000`. Check that
  script and ask before assuming what prod has applied.
- **2026-10-19 incident**: anon/authenticated could call `SECURITY DEFINER` RPCs that
  take `p_user_id`, so callers could impersonate other users. Public anon could also
  call `n8n_*` RPCs. The fix: hotfix `supabase/hotfix/20261019_revoke_impersonation.sql`,
  migrations `20261020110001` (session actor / RBAC), `20261020120000`
  (`assert_rpc_caller_is_user`), `20261020120001`/`120002` (EXECUTE revokes),
  `20261020130000` (Postgres rate limits), and `20261020140000` (n8n lockdown).
  See `docs/SECURITY-AUDIT-2026-10-19.md` and `docs/SECURITY-SWEEP-2026-10-18.md`.
  Contract tests: `lib/rpc-caller-bindings.test.ts`, `lib/revoke-impersonation-rpc.test.ts`.
- **`20261018120000_blog_posts.sql` is superseded. Do not apply it** (see Blog).

## Integrations

- **Stortinget** (`data.stortinget.no`, read-only): saker, publications, questions,
  høringer, voteringer.
- **n8n** handles every scheduled and AI job. It calls app endpoints with header
  `x-cron-secret: $CRON_SECRET` (`/api/cron/*`, `/api/ops/*`) and receives
  fire-and-forget webhooks from the app. Its jobs:
  - sak flow: sync-issues → document embeddings → AI summaries
  - **Retired 2026-11-01:** system-poll (Reels) drafts (`create_system_poll_draft` → admin
    `publish_poll`). Legacy workflows remain in repo; do not schedule new runs without owner yes.
  - høringer packaging (`/api/cron/package-opinion-innspill` → `N8N_HEARING_INNSPILL_WEBHOOK_URL`)
  - blog drafts: `POST /api/ops/blog/drafts` (`verifyOpsSecret`, `x-cron-secret`) creates a
    Payload draft; on `200` + `created: false` n8n must read `cmsStatus` (see Blog below).
    `POST /api/ops/blog/social-posted` marks a Payload post as shared
  - admin Research jobs: fm-web `POST` HMAC webhooks to `N8N_RESEARCH_WEBHOOK_BASE/{deepen|blog|reel}`;
    n8n writes back via `n8n_upsert_research_brief` / `n8n_set_research_output` (service_role).
    Contract: `docs/n8n/research-webhook-contract.md`
  - pipeline health (`workflows/n8n/pipeline-health.workflow.ts`); errors go to
    `workflows/n8n/ops-error-handler.workflow.ts`; admin alerts use `POST /api/ops/n8n-notify`
- **Ollama** (via n8n, never from the app): target model `gemma4:26b`. Repo workflow
  configs still pin older ids (e.g. `gemma4:e2b-it-qat` in
  `workflows/n8n/system-poll-draft.shared.ts`; `qwen3:4b` / `nomic-embed-text` in
  `lib/trust/ai-transparency.ts`). Verify in n8n before changing anything.
- **Stripe**: Stemme+ checkout and webhook (`/api/webhooks/stripe`). The UI says
  "not configured" when `STRIPE_SECRET_KEY` / `STRIPE_STEMME_PLUS_PRICE_ID` are missing.
- **Bluesky**: blog posts are shared there. On publish `fm-cms` fires
  `BLOG_PUBLISHED_WEBHOOK_URL` (configured on `fm-cms`, not `fm-web`) and n8n posts.
- **X** — kun deling (ingen posting til X fra app eller n8n).
- **Reddit** (interessesignal, ikke fakta): read-only via **Arctic Shift** (`r/norge`, `r/norske`,
  `r/Nordmenn`, per subreddit — aldri slått sammen). n8n skriver med
  `n8n_upsert_reddit_signals` (`service_role`) → `reddit_signals`. Kontrakt:
  `docs/n8n/reddit-signals-contract.md`. Svarverdi (`reply_worth`) scorer om admin bør svare;
  kontrakt `docs/n8n/reddit-reply-worth-contract.md`. Ingen auto-post — kun admin-utkast (fase 2).
- SMTP for notifications and digests. SearXNG for Stemme+ chat source search.

## Blog

- **Payload CMS (`cms/`, Coolify `fm-cms`) is the source of truth for `/blogg`.**
  `lib/blog/service.ts` reads published posts from Payload via `lib/cms/payload-client.ts`
  (`Authorization: users API-Key <CMS_API_KEY>`, a `reader`-role Payload user). Routes:
  `/blogg`, `/blogg/[slug]`, `/blogg/side/[n]`, `/blogg/tema/[slug]`, `/blogg/rss.xml`.
  If `CMS_URL` / `CMS_API_KEY` are unset, the blog shows honest empty states.
- **n8n blog drafts go to Payload**: `POST /api/ops/blog/drafts` creates a draft
  (`_status: draft`, review state `til_vurdering`) with `CMS_AGENT_API_KEY` (`agent` role,
  falls back to `CMS_API_KEY`). Editors publish in the Payload admin, never n8n.
  Response JSON includes `id`, `slug`, `adminUrl`, `created`, and `cmsStatus`
  (`draft` | `published` | `unknown`).   **n8n must inspect `cmsStatus` on HTTP 200 when
  `created: false`** (idempotent retry / duplicate `source_event`): only `draft` means a draft
  exists and the retry can stop quietly. Treat `published` and `unknown` as ops alert / manual
  CMS check (same class as mistaken publish), not as «utkast finnes». Error responses may also include
  `id` / `adminUrl` / `cmsStatus` when the post exists in CMS.
  `POST /api/ops/blog/social-posted` calls `fm-cms` `/api/blog-ops/social-posted`
  signed with HMAC (`REVALIDATE_SECRET`). `fm-cms` calls `/api/revalidate/blog` on publish.
  **Auto content-feedback:** n8n-utkast (`origin: n8n`) trigger en fire-and-forget-hook i
  fm-cms (`afterChange` / `afterDelete`) mot `POST /api/ops/content-feedback` på fm-web
  (HMAC `x-fm-timestamp` + `x-fm-signature` over `ts.POST./api/ops/content-feedback.body`;
  secret **kun** `CMS_CONTENT_FEEDBACK_WEBHOOK_SECRET`). CMS trenger `FM_WEB_URL` (ingen fallback).
  fm-cms pinnes manuelt i Coolify — Chief of Staff må oppdatere pin og env ved deploy.
  Blogg redigeres i Payload (`CMS_URL`/admin), ikke i fm-web admin-hub.
- **«Om Folkets Meninger» på bloggen**: kategorien `om-folkets-meninger` viser publiserte innlegg
  som andre temaer. Utkast til kategorien lages av n8n utenfor repoet (ikke app-serverens
  `ANSWER_LLM`). Admin godkjenner på `/dashboard/admin/blogg`: `GET`/`PATCH
  `/api/admin/blog/about-pending` leser Payload `posts` med `draft: true`,
  `where[_status][equals]=draft`, `where[review.state][in]=til_vurdering,ny` og
  `where[category][equals]` = id for slug `om-folkets-meninger` (fra Payload `categories`).
  `PATCH` med `publish`/`discard` bruker `applyBlogDraftPayloadVerdict` (samme som
  blogg-vurdering). Forbudte uttrykk i om-innlegg styres av `findForbiddenAboutTerms` i
  `lib/blog/about-blog.ts` (samme regler som AGENTS.md «Never do this»).
- **Forslag til om-innlegg**: `/dashboard/admin/blogg` viser «Foreslåtte innlegg»
  (`GET`/`POST /api/admin/blog/suggestions`). Motoren i `lib/blog/about-suggestions*.ts` bruker
  Om-teksten, endringslogg, veikart, about:-utkast og publiserte innlegg i `om-folkets-meninger`,
  pluss produktrelevante research-klynger. Valgfritt SearXNG-søk gir bare vinkler. Uten
  `SEARXNG_BASE_URL` sier siden fra og viser likevel de interne forslagene. Treff fra eget
  domene droppes. Reddit er interessesignal, ikke fakta. «Avvis» og «Utsett» lagres i
  `about_blog_suggestions` (migrasjon `20261121180000`, manuell apply, ikke kjørt mot
  prod herfra). Mangler tabellen, feiler forslagsfeltet ærlig.
  `research_topics.title` og omtale-URL-er eksponeres ikke på offentlige API-er.
- **Blog ISR / build**: runtime CMS failures on `/blogg` throw so ISR keeps the last good HTML.
  During `next build`, if CMS is down, blog index routes render «midlertidig utilgjengelig» via
  `BlogCmsUnavailableShell` (`unstable_noStore`) og **`/blogg` forblir dynamisk (ƒ) for den
  deployen** til en senere build lykkes med CMS oppe. Sitemap utelater blogg-URL-er ved
  loader-feil, men beholder statiske og sak-oppføringer.
- **`20261018120000_blog_posts.sql` (Supabase `public.blog_posts`) is superseded and must
  still NOT be applied.** Do not build on the Supabase blog table. All blog work targets Payload.
- Setup and env: `infra/coolify/cms.md`, `cms/.env.example`. **`SERVER_URL`**
  must be the public CMS origin (`https://cms.folkets-meninger.no`); optional
  aliases `PAYLOAD_PUBLIC_SERVER_URL` / `NEXT_PUBLIC_SERVER_URL`. **`WEB_PUBLIC_URL`**
  is included in Payload `cors`/`csrf` with `SERVER_URL` (no wildcards). Admin
  login: per-account lockout (5 attempts / 15 min) plus IP+email throttle on
  `POST /api/users/login` (Traefik `X-Real-Ip` / rightmost `X-Forwarded-For`);
  API keys (`useAPIKey`) unchanged for agent/reader roles. Payload SQL migrations
  in `cms/src/migrations/` run automatically on **fm-cms** boot in production
  (`prodMigrations` + `instrumentation.ts`).

## Architecture map

```text
app/                 public pages, /dashboard, /blogg, API routes (/api/cron, /api/ops, /api/admin…)
components/          UI (saker, polls, profile, chat, blog, dashboard)
lib/                 Stortinget clients, Supabase clients, services, admin gate, rate limits
supabase/migrations/ schema, RLS, RPCs (manual apply)
supabase/hotfix/     one-off prod SQL (manual apply)
supabase/tests/      security guard / JWT smoke SQL used by db-security
workflows/n8n/       n8n workflows (forum pipelines archived in archive/forum/)
cms/                 Payload CMS 3 app (fm-cms): blog posts, categories, media, blog-ops endpoints
infra/               coolify/ (cms.md + historical plan), searxng/
```

## Subsystem notes

### Saker, stances, sync

- `GET /api/cron/sync-issues` → `lib/stortinget-sync.ts`, scheduled by
  `workflows/n8n/app-cron.workflow.ts`.
- `lib/sak-status.ts` decides "Under behandling" vs "Ferdigbehandlet". It merges
  detail `ferdigbehandlet`, DB state, list `status`, and `innstilling_*`. Quirk: list
  exports can keep `status=1` after a sak is finished. Treat `innstilling_id > 0` with
  `innstilling_kode` 1 or 2 as a finished-sak hint. Repair with
  `npx tsx scripts/backfill-sak-status.ts --pending-only`.
- **Egress:** list, sync, and overlay queries must not select full `detail_json`.
  Keep it for sak detail pages and AI source builds. List cache:
  `lib/stortinget-saker-cache.ts` (returns `[]` during build). Detail cache:
  `lib/stortinget-detail-cache.ts` (24 h).
- **Per-sak For/Mot/Avstår voting is retired**: `POST /api/vote` returns 410, and
  `cast_vote` is service_role only. Users mark a **stance** (`enig` / `uenig` /
  `ikke_interessert`) via `POST /api/stance` (`lib/stances/`). Public aggregates
  are k-anonymous (`STANCE_PUBLIC_MIN_ENGAGED`).
- **Folkets vilje vs. Stortinget**: `data.stortinget.no/eksport/voteringer`, needs at
  least `ALIGNMENT_MIN_FOLK_VOTES` (5).

### Polls / Reels (Utforsk)

- **System Reels and system polls retired 2026-11-01.** Do not add new system-poll drafts,
  Reels generation, or `publish_poll` for `system` polls. Legacy `system` rows and admin routes
  may remain until cleaned up.
- `polls` (`stortinget` | `system`; legacy `citizen` rows are hidden), anonymous
  `poll_votes`, encrypted receipts. Choices are `ja`/`nei`/`blank`. Voting requires login.
  Stortinget-aligned polls on Utforsk remain; the n8n/Ollama Reels pipeline is off.
- Fylke breakdowns only count `users.fylke_code` when `fylke_verified` is true.
- **Avstemningsvarsel (terskel)** og **vekkerklokke** bruker felles ferskhet i
  `lib/freshness/`: sak/tema med siste aktivitet eldre enn **90** dager gir ikke varsel
  eller rapportutkast med mindre unntak (ny relatert aktivitet siste **30** dager via
  kategori, `research_topics.cluster_id`, `topic_external_signals.related_issue_ids`
  eller votering i cachet `detail_json`; tema som allerede passerer eksisterende
  terskelvurdering; nye brukermeninger siste 30 dager). Standardgrenser:
  `lib/freshness/config.ts`. n8n: `POST /api/ops/freshness-check` (`x-cron-secret`, batch
  1–100, ingen DB-skriving). Dedikert voteringstabell finnes ikke — votering i saksgang
  fra cachet `detail_json` (ikke live Stortinget-API i cron-løkken).

### Høringer

- `/dashboard/horinger[/<id>]` requires login. Fetched live from
  `data.stortinget.no/eksport/horinger` (`lib/stortinget-horinger.ts`). Treat sentinel
  dates (`/Date(-62135596800000)/`, `01.01.0001`) as missing.
- Local comments: `POST /api/hearings` → `create_hearing_comment`. Requires public
  first and last name. Comments are not sent to Stortinget.
- Cached hearings for RAG (migration `20261022102000`): `stortinget_hearings`,
  `hearing_documents`, `document_chunks.hearing_id` / `hearing_document_id`. n8n sync:
  `n8n_upsert_stortinget_hearing`, `n8n_*_hearing_document*` RPCs (`service_role` only).

### Document ingest (Docling + embeddings)

- Sak/hearing markdown ingest from n8n Docling: `n8n_upsert_docling_document(p_target,
  p_doc, p_chunks)` with `p_target` `sak` | `horing`. Writes `content_markdown` on
  `stortinget_issue_documents` (never `content_full_text`). Rejects empty or all-blank
  `p_chunks` (`{status:'error'}`) — never deletes chunks without replacements. Omitted
  doc fields keep existing values (no `Dokument`/`unknown` defaults). `content_hash` must
  match `documentContentHash` (SHA-256 of markdown after CRLF→LF and trim). Same hash as
  stored → `{status:'unchanged'}` (legacy `embedding` / `embedding_v2` untouched). On
  re-ingest, chunk rows keep legacy embeddings until content changes (then re-embed).
  Hearing chunks: `issue_id` NULL per #178 CHECK; optional sak link in `metadata.issue_id`.
  Unknown `issue_id` on sak path → `{status:'skipped_no_issue'}`.
- Chunker id **`md-sections-v1`** in `lib/document-chunking.ts` (~3500 chars, 15% overlap,
  TOC dropped, `page_start` / `page_end` in metadata).
- Parallel **bge-m3** store: `document_chunks.embedding_v2 vector(1024)` (migration
  `20261022100000`). Backfill RPCs (`service_role`): `list_chunks_missing_v2(limit,
  issue_id?, hearing_id?)`, `save_embeddings_v2(rows, model, force?)` →
  `{saved, failed, skipped}` — skips rows that already have `embedding_v2` unless
  `p_force`; bad ids count as `failed` without aborting the batch. Poison rows via
  `embedding_v2_status` / `embedding_v2_attempts` (skip after 3 failures). A/B eval:
  `match_document_chunks_v2` (`service_role` only).
- New Docling chunks keep legacy `embedding_status = 'pending'` until the nomic pipeline
  or a deliberate cutover; v2 backfill is separate.
- Legacy nomic `embedding vector(768)` + existing n8n embed workflow stay unchanged until
  eval flips hybrid RAG to v2.
- **Follow-up:** documents linked to multiple `issue_id`s still upsert under a single
  `issue_id` per RPC call (n8n may pass `issue_ids[]` later).

### Folkets meninger (UGC) and innspill

- `/dashboard/folkets-meninger`: structured opinions plus one reply per user via
  `create_citizen_opinion` / `create_citizen_opinion_reply`. Sak filter: `?sak=<id>`.
- Opinion innspill (`lib/innspill/`): endorsement threshold 10, then
  `/api/cron/package-opinion-innspill` builds the package and calls n8n. This is not
  a Stortinget submit API.
- Reporting: `POST /api/opinions/report` → `report_content`.

### Identity, admin, Stemme+

- Admin: `public.user_roles` + `is_admin()` via `lib/admin/gate.ts`. Hub:
  `/dashboard/admin` (Appens fremtid, Research, Vurder, Statistikk, Brukere, Stemme+).
  **Statistikk** (`/dashboard/admin/statistikk`): visitor counts, user lifecycle (registered,
  signed in 30d, inactive), blog paths, personal share links, HTTP errors (app + Traefik
  aggregates). First-party `analytics_events`, `analytics_http_daily`, and `share_links`; RPCs are
  service_role-only (`insert_analytics_event`, `admin_get_user_metrics`,
  `admin_get_share_link_stats`, `admin_get_analytics_overview`, `admin_get_http_errors`,
  `purge_analytics_events_older_than`, `n8n_upsert_analytics_http_daily`, `create_share_link`,
  `list_my_share_links`). Migrations `20261101120000`–`20261101140000` and
  `20261122120000`–`20261122130000` are manual — until applied, the page shows an honest empty
  state. Collect skips likely bots (`lib/analytics/bot.ts`). Public `/l/{code}` redirects and logs
  a click. Optional self-hosted Umami (`infra/coolify/umami.md`) is off unless
  `NEXT_PUBLIC_ANALYTICS_ENABLED=true`. Traefik aggregat-runbook:
  `infra/coolify/access-log-metrics.md`.
  **Vurder** (`/dashboard/admin/vurder?fane=blogg|sammendrag`; Reels-fane retired 2026-11-01)
  samler vurdering av bloggutkast og AI-sammendrag.
  `POST /api/admin/content-feedback` kaller `admin_submit_content_feedback` først.
  Mangler funksjonen i PostgREST (PGRST202, `20261021140000` ikke lagt inn), lagres
  raden via `upsert_content_feedback`. Regenerering av avviste sammendrag starter
  først når den migrasjonen er lagt inn.
- Sak-sammendrag vises fra `issue_ai_summaries` uavhengig av vurdering. Saksiden
  viser fortellingen med en gang raden finnes. Vurder-fanen lister sammendrag enten
  de er vurdert eller ikke.
  `readAiSummaryFromDb` / `getAiSummaryFromDb` prøver kolonnen `forslag` og, ved
  Postgres `42703` (`20261021170000` ikke lagt inn), henter raden uten den.
  Kolonnesvikt er ikke «mangler sammendrag»; lesefeil (`read_failed`) skal ikke
  trigge genererings-webhook.
- **Research** (`/dashboard/admin/research`, cluster detail `/dashboard/admin/research/[id]`):
  action clusters from action capture (`lib/admin/oppfanget/` list/filters; UI label Research).
  Admin actions deepen/blog/reel → `lib/admin/research/` + `POST /api/admin/research/...`;
  rows in `public.research_briefs` (`20261021130000_research_briefs.sql`, manual apply).
  No embedding column yet; if added later use **bge-m3** → `vector(1024)`. Legacy
  `/dashboard/admin/oppfanget` redirects with query preserved.
- Public activity is opt-in (`users.activity_visibility`, `private` by default).
- Stemme+ (`users.subscription_tier`) gates BYOK AI chat (the orb overlay;
  `/dashboard/chat` only deep-links it). User LLM keys are encrypted in
  `user_llm_credentials` with `BYOK_ENCRYPTION_KEY`. Never log or return a key.
  Chat (`POST /api/chat`) uses the request session, not service_role.

### Appens fremtid

- `/dashboard/appens-fremtid`: forslag, endringslogg, veikart (`app_suggestions*`,
  `app_changelog_entries`, `app_roadmap_items`). Admins choose which forslag open for
  voting. Fider is not used by the app.
- **PR-mal:** `.github/PULL_REQUEST_TEMPLATE.md` — `Roadmap:` / `Changelog:` (bokmål). Parser:
  `lib/app-future/pr-fields.ts`. CI: `pr-app-future-fields` (::warning::, failer ikke). Etter merge:
  n8n → `ingest_pr_app_future` (`docs/app-future-pr-ingest.md`). `[lokal-ai]`-titler = skip/ingen.

## Environment

Canonical template: `.env.example`. Key server-only vars: `SUPABASE_SERVICE_ROLE_KEY`,
`CRON_SECRET`, `N8N_*_WEBHOOK_URL`, `N8N_RESEARCH_WEBHOOK_BASE` / `N8N_RESEARCH_WEBHOOK_SECRET` / `N8N_RESEARCH_WEBHOOK_TOKEN`,
`CMS_URL` / `CMS_API_KEY` / `CMS_AGENT_API_KEY` /
`REVALIDATE_SECRET` (blog, see `infra/coolify/cms.md`), `SMTP_*`,
`BYOK_ENCRYPTION_KEY`, `SEARXNG_BASE_URL`, `STRIPE_*`. Public:
`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`NEXT_PUBLIC_STORTINGET_*`. Prod values live in Coolify, never in the repo.

## Local dev and validation

- npm only (`package-lock.json`). `.env.local` is required:
  `npm run env:test` (from `.env.test`) or copy `.env.example`. Local Docker Supabase:
  `npm run supabase:start`.
- Validate with `npm run lint`, `npm run build`, `npm run test:unit` (tsx; the first
  run downloads it), and `npm run test:e2e` (Playwright, `.env.test`).
- No `npm run eval` script on `main` yet (evals are on open PR #162).
- `/dashboard/*` is login-gated except sak, politiker, utforsk, avstemninger, and
  folkets-meninger pages. Sak pages fetch Stortinget live (10–30 s on a cold load).
- Test logins: email signups need confirmation. Create a pre-confirmed user via the
  Auth admin API (`email_confirm: true`) with the service role on a **test** project,
  never prod. `@example.com` is rejected.
- Theme: use semantic tokens from `app/globals.css` (`bg-card`,
  `text-muted-foreground`, `border-border`, `text-brand`), not hard-coded grays.

## Documentation

| File | Covers |
|------|--------|
| `AGENTS.md` | Compact agent index (inject every run) |
| `docs/agents/reference.md` | This file — full agent runbook |
| `README.md` | Setup and orientation |
| `supabase/README.md` | Schema, RPCs, migrations, DB runbooks |
| `workflows/n8n/README.md` | Workflow IDs, payloads, deployment |
| `docs/SECURITY-AUDIT-2026-10-19.md` | RPC/API security matrix, incident fixes |
| `docs/security-allowlist.md` | db-security allowlist |
| `infra/coolify/README.md` | Historical Alternativ C / forum-removal plan |
| `infra/searxng/README.md` | SearXNG for chat search |
