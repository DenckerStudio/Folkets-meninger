# n8n – Folkets Meninger

Credential i n8n: **Folkets Meninger Self-hosted** (`supabaseApi`). Ikke Postgres-noden / «Fokets Meninger».

Etter `20260823200000_n8n_postgrest_rpcs.sql` (`supabase db push`) skriver n8n via SECURITY DEFINER-RPC-er. Direkte tabell-INSERT treffer RLS (42501) på self-hosted PostgREST.

| Workflow | Status | Live |
|----------|--------|------|
| AI-sammendrag backfill | Aktiv | https://n8n.heyklever.app/workflow/GP666Zq84qc19tcE |
| Dokument embeddings (RAG) | Aktiv | https://n8n.heyklever.app/workflow/IkedEmJEJFqj7ZnM |
| App cron | Aktiv | https://n8n.heyklever.app/workflow/rwiy05sitrv5QDbQ |
| Motforslag horingsinnspill | Aktiv | https://n8n.heyklever.app/workflow/VX3uRDi7cVRwpxuQ |
| Pipeline-helse | Aktiv | https://n8n.heyklever.app/workflow/m6lHrqTxSVdJTcma |
| n8n feilvarsling | Aktiv | https://n8n.heyklever.app/workflow/iBNVwqPIsvf0JmTc |
| Analytics HTTP daily | Utkast (ikke publisert) | `analytics-http-daily.workflow.ts` — se `infra/coolify/access-log-metrics.md` |
| Analytics events retention | Utkast (ikke publisert; krever Mathias-ja) | `analytics-events-retention.workflow.ts` — separat fra HTTP-aggregat |
| Forum (v9/v12/v13/RSS) | Arkivert | `archive/forum/` |

## Anbefalt sak-flyt

```text
App cron 03:00  →  sync-issues
                 →  dokument-ingest (app)
                 →  embeddings-webhook
                 →  (chunks ready) AI-sammendrag-webhook
```

Tom kø er suksess (ikke Ollama-kall). Tynne sammendrag (< 180 tegn) med ferdig RAG plukkes på nytt av `n8n_list_issues_missing_ai_summary`. Pipeline-helse kl 08:00 tar catch-up og varsler admin ved stor kø.

## Feilhåndtering og app-fallback

Aktive flyter har **per-node retry** (`retryOnFail` / `maxTries`) og `onError` slik at Ollama/webhook-feil ikke river ned hele kjeden.

| Flyt | Ved node-feil | App-backup |
|------|----------------|------------|
| AI-sammendrag | Agent `continueErrorOutput` — rad skrives ikke. In-workflow Error Trigger → `/api/ops/n8n-notify` | `ai_summary_requested_at` + `GET /api/cron/n8n-retry` / sak-side poller webhook |
| v2 embedding-kø | Chunk mangler `embedding_v2` (`embedding_v2_status=pending`). Backfill/watchdog på Coolify | `triggerEmbeddingV2Queue` fra ingest + `scripts/backfill-embedding-v2.ts` / `save_embeddings_v2` |
| App cron | HTTP mot `/api/cron/*` retried én gang. In-workflow Error Trigger → `/api/ops/n8n-notify` | Endepunktene er selvstendige (`x-cron-secret`) og kan kalles uten n8n |
| Motforslag innspill | In-workflow Error Trigger → `/api/ops/n8n-notify` | Appen logger webhook-feil; rapporten kan postes på nytt |

**Error Trigger (to lag):**

1. **I kilde (samme flyt):** hver produksjonsflyt har `Error Trigger` → Format workflow error → Error notify settings → `POST /api/ops/n8n-notify`. Fabrikken ligger i [`in-workflow-error-notify.ts`](in-workflow-error-notify.ts). Dette er fallbacken i repo — ikke console-only. Fyll `cronSecret` i «Error notify settings».
2. **Live n8n (delt handler):** [`ops-error-handler.workflow.ts`](ops-error-handler.workflow.ts) (samme live-ID som [`error-handler.workflow.ts`](error-handler.workflow.ts)) er publisert som `iBNVwqPIsvf0JmTc`. `settings.errorWorkflow` peker hit på AI-sammendrag, embeddings, app cron, motforslag og pipeline-helse. En satt `settings.errorWorkflow` **tar over** for in-workflow Error Trigger i produksjon. Ikke endre live `settings.errorWorkflow` herfra.

Begge POST-er til `POST /api/ops/n8n-notify` (`x-cron-secret`); appen logger til `n8n_ops_events` og e-poster admin når SMTP er satt. Fyll `cronSecret` i n8n «Notify settings» på den delte handleren.

**App cron n8n-retry** (hver 2. time i `app-cron.workflow.ts`):

```bash
curl -sS -H "x-cron-secret: $CRON_SECRET" \
  "https://www.folkets-meninger.no/api/cron/n8n-retry"
```

Appen genererer **ikke** LLM-innhold selv. Hvis n8n/Ollama er nede, beholdes pending-flagg og cron/webhook kan kjøres på nytt.

## AI-sammendrag backfill (Ollama)

Workflow-kilde: [`ai-summary-backfill.workflow.ts`](ai-summary-backfill.workflow.ts)

**Live workflow:** https://n8n.heyklever.app/workflow/GP666Zq84qc19tcE

## Flyt

1. Hent `stortinget_issues` uten rad i `issue_ai_summaries` (schedule) eller via webhook + `id`
2. Bygg kontekst fra `title`, `summary`, `detail_json` (Code)
3. **AI Agent** med **Ollama Chat Model** → strukturert JSON (`hva`, `hvem`, `kostnad`)
4. Upsert til `issue_ai_summaries` (ingen speiling til `stortinget_issues`)

Appen genererer ikke sammendrag selv — den leser Supabase og poller `GET /api/sak/[id]/ai-summary` til rad finnes.

Etter `20260823210000_n8n_ai_summary_rich_context.sql` henter n8n `ai_summary_source_context`, dokumentutdrag og `document_chunks` (ikke full `detail_json`). Prompten ber om 5–8 setninger. Ollama: `numPredict` 2200, `numCtx` 16384, `think: false`. Dokumentingest bygger kilden på nytt og kjører webhooken om igjen så tynne sammendrag overskrives.

## Konfigurasjon i n8n

| Nøkkel | Hvor | Verdi |
|--------|------|--------|
| **Ollama credential** | «Ollama Heyklever» | Base URL: `https://ollama.heyklever.app` |
| **Modell** | Under «Ollama Chat Model» | f.eks. `llama3.2:3b-text-q4_K_M` |
| **batchLimit** | «Backfill settings (schedule)» | `1` (anbefalt) |
| **Supabase** | «Folkets Meninger Self-hosted» (supabaseApi) | Supabase URL + service role via n8n Supabase node |

n8n blokkerer `$env` i noder — ikke bruk `$env` for app-URL her.

## Webhook fra appen

```bash
N8N_AI_SUMMARY_WEBHOOK_URL=https://n8n.heyklever.app/webhook/folkets-ai-summary
# Valgfritt til n8n aktiverer Header Auth på webhooken (samme mønster som Research):
N8N_AI_SUMMARY_WEBHOOK_TOKEN=
```

| Variabel | Beskrivelse |
|----------|-------------|
| `N8N_AI_SUMMARY_WEBHOOK_URL` | Full webhook-URL til `folkets-ai-summary` |
| `N8N_AI_SUMMARY_WEBHOOK_TOKEN` | Egen statisk token for header `X-FM-Webhook-Token` — ikke logg. Uten verdi sender fm-web ingen ekstra header (bakoverkompatibel). Se også [`docs/n8n/research-webhook-contract.md`](../../docs/n8n/research-webhook-contract.md) (`N8N_RESEARCH_WEBHOOK_TOKEN`). |

`lib/trigger-ai-summary-webhook.ts` kalles når sak synkes uten sammendrag, og fra `GET /api/sak/[id]/ai-summary` mens rad mangler. Cron `n8n-retry` bruker samme path via `lib/n8n/retry-pending.ts`.

**n8n (interne HTTP-noder):** `pipeline-health` («Catch-up AI summaries») bruker Header Auth-credential «FM AI Summary Webhook Token» (`X-FM-Webhook-Token`) mot `folkets-ai-summary` — ikke `$env` i Code-noder. Legacy nomic `document-embeddings` er arkivert under `archive/legacy-document-embeddings/`; v2 backfill eier køen.

**Mottaker-webhook i `ai-summary-backfill.workflow.ts`:** Noden `Webhook new issue` (`folkets-ai-summary`) bruker `headerAuth` og credential **«FM AI Summary Webhook Token»** (samme som `pipeline-health`). **`N8N_AI_SUMMARY_WEBHOOK_TOKEN` må være satt på fm-web og deployet før workflowen publiseres eller aktiveres** — ellers får kallere 401.

**Andre kilder:** Ingen annen workflow-kilde i repo POSTer til `folkets-ai-summary`. `scripts/backfill-ai-summaries-v2.mjs` POSTer direkte — oppdateres separat ved behov.

### Utrulling Header Auth (folkets-ai-summary)

1. Opprett n8n **Header Auth**-credential med header-navn `X-FM-Webhook-Token` (navn i n8n: **FM AI Summary Webhook Token**).
2. Sett `N8N_AI_SUMMARY_WEBHOOK_TOKEN` på **fm-web** i Coolify og **redeploy** fm-web (samme verdi som i credential) **før** du publiserer/aktiverer `ai-summary-backfill` eller `pipeline-health` mot prod.
3. Koble credential i live n8n til nodene som allerede refererer til det i repo (`pipeline-health` «Catch-up AI summaries», `ai-summary-backfill` «Webhook new issue»).
4. Verifiser én trigger fra fm-web (sak uten sammendrag / `GET /api/sak/[id]/ai-summary`) og én fra cron (`GET /api/cron/n8n-retry`).

**Rollback:** Deaktiver workflowene eller slå av Header Auth på webhook-noden i live n8n. fm-web uten token eller med feil token gir 401 mot en beskyttet webhook.

## Triggere

| Trigger | Oppførsel |
|---------|-----------|
| **Every 30 minutes** | RPC-kø → én sak med id → Ollama → upsert (inkl. v2-felter) |
| **Webhook POST** | `{ "stortinget_issue_id": "…" }` → `n8n_get_issue_ai_summary_context` → Ollama → lagre → JSON-svar |

Tom kø / manglende sak-id avbrytes **før** Ollama. `n8n_upsert_issue_ai_summary` krever `p_issue_id` (PostgREST matcher på parameternavn).

## Test webhook

```bash
curl -X POST "$N8N_AI_SUMMARY_WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  ${N8N_AI_SUMMARY_WEBHOOK_TOKEN:+-H "X-FM-Webhook-Token: $N8N_AI_SUMMARY_WEBHOOK_TOKEN"} \
  -d '{"stortinget_issue_id":"200329"}'
```

## Supabase-skjema

Etter migrasjon `20260529120000_simplify_issue_ai_summaries.sql`:

| Beholdes | Fjernet |
|----------|---------|
| `issue_ai_summaries`: `stortinget_issue_id`, `hva`, `hvem`, `kostnad`, `created_at`, `updated_at` | `context_hash`, `approved_at`, `hva_approved_at`, `hvem_approved_at`, `kostnad_approved_at`, `cards_json`, `cards_approved_at` |
| — | `stortinget_issues.ai_summary_json`, `ai_summary_generated_at` |

Kjør `supabase db push` etter pull.

## Forum — arkivert (produkt fjernet)

Forum-**pipelines** er **inaktive**. Kilder og dokumentasjon ligger under
[`archive/forum/`](archive/forum/). Deaktiver eventuelle gjenværende live n8n-workflows som
berører `forum_*`-tabeller. App-env bruker ikke lenger `N8N_FORUM_*`.

<details><summary>Historical notes (v12/v13/v5)</summary>

## Forum (v12 – Regjeringen RSS + prompt generator)

| Steg | Kilde | Webhook |
|------|--------|---------|
| **1 Regjeringen RSS** | [`forum-regjeringen-rss-ingest.workflow.ts`](forum-regjeringen-rss-ingest.workflow.ts) | RSS Feed Trigger + cron `*/30` (RSS Read) |
| **2 Prompt generator** | [`forum-prompt-generator.workflow.ts`](forum-prompt-generator.workflow.ts) | schedule + `POST /webhook/folkets-forum-prompt-generator` |

**Dok:** [`FORUM-PROMPTS-v12.md`](FORUM-PROMPTS-v12.md)

**Arkivert i n8n:** RSS `6yy1ESY2Zy7cWgtF` · Prompt generator `vOP2zPflfT0yBvDQ`

**Env:** `N8N_FORUM_SYNTHESIS_WEBHOOK_URL` → `https://n8n.heyklever.app/webhook/folkets-forum-prompt-generator`

**Deploy:**

```bash
node scripts/bundle-forum-regjeringen-rss-workflow.mjs /tmp/regjeringen-rss.ts
node scripts/bundle-forum-prompt-generator-workflow.mjs /tmp/prompt-generator.ts
npm run deploy:forum-v12 -- --publish
```

Arkivér v10/v11 scout/journalist/editor etter deploy (allerede arkivert — se FORUM-PROMPTS-v12.md).

## Forum v13 – Stortinget-sak RAG

| Steg | Kilde | Webhook |
|------|--------|---------|
| **Sak-RAG prompt generator** | [`forum-sak-prompt-generator.workflow.ts`](forum-sak-prompt-generator.workflow.ts) | cron daglig 06:00 + `POST /webhook/folkets-forum-sak-prompt-generator` |

**Dok:** [`FORUM-PROMPTS-v13.md`](FORUM-PROMPTS-v13.md)

**Env:** `N8N_FORUM_SAK_PROMPTS_WEBHOOK_URL`

**Deploy:**

```bash
N8N_API_KEY=... npm run deploy:forum-v13-sak-prompt -- --skip-test
```

Deploy-scriptet eksporterer workflow JSON, gjenbruker Supabase/Ollama-credentials
fra eksisterende workflows, finner eller oppretter workflowen, aktiverer den, og
kan smoke-teste webhooken når `--skip-test` utelates.

**App:** Admin pipeline viser sak-kandidater via `get_sak_prompt_coverage()`; sak-side hadde forum-admin-generering (produktet er fjernet).

**Opprydding feilaktige aktive prompts:** [`scripts/archive-misaligned-forum-prompts.sql`](../../scripts/archive-misaligned-forum-prompts.sql)

## Forum trending prompts (v5 – SearXNG + RSS, alltid draft)

Workflow-kilde: [`forum-trending-prompts.workflow.ts`](forum-trending-prompts.workflow.ts)

**Tidligere live (fjernet/arkivert):** `MloIdsnX7FozM4dv`

**v5:** alignment-gate, dedupe 0.55, min 4 kilder, **alltid `draft`** → admin-godkjenning i appen (`/dashboard/admin/forum-prompts`).

Deploy:

```bash
node scripts/build-n8n-forum-prompts-ops.mjs /tmp/n8n-forum-prompts-ops.json
node scripts/build-n8n-forum-prompts-topology-ops.mjs /tmp/n8n-forum-prompts-topology-ops.json
```

| Nøkkel | Backfill settings |
|--------|-------------------|
| `batchLimit` | `10` (maks 8 per kjøring) |
| `searxngBaseUrl` | f.eks. `http://192.168.50.154:8002` (arkiverte forum-workflows) |
| `longRunningMinDays` | `14` |

Webhook: `POST /webhook/folkets-forum-prompts` (env `N8N_FORUM_PROMPTS_WEBHOOK_URL`).

</details>

## Dokument ingestion + RAG embeddings

**Live workflow:** https://n8n.heyklever.app/workflow/IkedEmJEJFqj7ZnM

**Lagring:** Appen cacher ikke publikasjons-HTML. Chunk-tekst lagres én gang i
`document_chunks`; n8n skriver embeddings til pgvector (påkrevd for RAG — n8n
er ikke vektorlager). Se migrasjon
`20260807112603_document_chunks_storage_efficiency.sql` og
`scripts/reclaim-document-storage.sql` ved `exceed_db_size_quota`.

App-side kilde:

- `lib/stortinget-detail-cache.ts` kaller `ingestSakDocuments` ved cache-hit og
  cache-refresh.
- `lib/stortinget-document-ingest.ts` parser saksdokumenter, henter visbar HTML
  fra Stortinget, lagrer kort `text_excerpt`, oppretter `document_chunks` med
  `embedding_v2_status='pending'`, og sletter `content_full_text`/`content_html`.
- `lib/trigger-embedding-v2-queue.ts` nudger v2-køen når nye chunks opprettes.
- Coolify one-off `scripts/backfill-embedding-v2.ts` fyller `embedding_v2` (bge-m3)
  via `n8n_claim_chunks_missing_v2` / `save_embeddings_v2`.

Supabase-migrasjoner: `20260617120000_sak_documents_rag.sql`,
`20260807112603_document_chunks_storage_efficiency.sql`,
`20260823180000_n8n_supabase_views_and_rpcs.sql` (view `n8n_issues_missing_ai_summary` for AI-backfill).

AI-sammendrag (`ai-summary-backfill`) inkluderer nå `rag_chunks` i kontekst når dokumenter er ingestet. Prompten ber også om konkrete grupper og kronebeløp når kilden har dem — brukes av konsekvens-kalkulatoren på sakssiden (`POST /api/sak/[id]/impact`).

Backfill / deploy:

```bash
npx tsx scripts/backfill-sak-documents.ts 10
npx tsx scripts/backfill-embedding-v2.ts
```

Feilsøking:

| Symptom | Sjekk |
|---------|-------|
| Ingen dokumenter | Saken mangler visbare dokumentreferanser, eller `parseSakDocuments` fant ingen |
| Chunks blir stående uten v2 | `n8n_embedding_backlog_health`, backfill-skriptet, og bge-m3 embed-endepunkter |
| AI-sammendrag mangler dokumentkontekst | Kjør dokumentbackfill først, deretter AI summary backfill/webhook |
| `exceed_db_size_quota` / 402 | Kjør `scripts/reclaim-document-storage.sql` som DB-eier, deretter `VACUUM FULL` |

## App cron (erstatter Vercel Cron)

Workflow-kilde: [`app-cron.workflow.ts`](app-cron.workflow.ts)

Vercel **Hobby** har ikke Cron Jobs (krever Pro). n8n scheduler kaller appens beskyttede endepunkter med header `x-cron-secret`.

| n8n schedule | App-endepunkt |
|--------------|---------------|
| Daglig 03:00 | `GET /api/cron/sync-issues` |
| Daglig 04:00 | `GET /api/cron/categories` |
| Daglig 04:30 | `GET /api/cron/labels` |
| Daglig 06:00 | `GET /api/cron/package-counter-proposals` |
| Hver 2. time | `GET /api/cron/n8n-retry` |
| Daglig 07:00 | `GET /api/cron/digest?frequency=daily` |
| Mandag 07:30 | `GET /api/cron/digest?frequency=weekly` |

`sync-issues` returnerer bl.a. `upserted`, `total`, `newIssueIds`,
`aiSummaryTriggered` og `detailsRefreshed`. `detailsRefreshed` er antall stale
pending saker som fikk detaljcache oppdatert i samme kjøring.

**Cron settings** (Set node — fyll inn i n8n, ikke commit secret):

| Felt | Verdi |
|------|--------|
| `appBaseUrl` | Prod-URL: `https://www.folkets-meninger.no` |
| `cronSecret` | Samme som `CRON_SECRET` i Vercel env (alle fire Cron settings-noder) |

**Live workflow:** https://n8n.heyklever.app/workflow/rwiy05sitrv5QDbQ

Manuell test:

```bash
curl -sS -H "x-cron-secret: $CRON_SECRET" \
  "https://www.folkets-meninger.no/api/cron/sync-issues"
```

**Feilsøking (HTTP 500/503 fra app):**

| Symptom | Årsak | Tiltak |
|---------|-------|--------|
| `503` + `CRON_SECRET is not configured` | `CRON_SECRET` mangler i Vercel env for `folkets-inspill` | Legg til `CRON_SECRET` i Vercel → Project Settings → Environment Variables (Production). Verdien må matche `cronSecret` i alle n8n «Cron settings*»-noder. Redeploy etterpå. |
| `401 Unauthorized` | Header `x-cron-secret` matcher ikke appens `CRON_SECRET` | Synkroniser secret mellom n8n og Vercel. |
| `200` + `skipped: smtp_not_configured` på digest | SMTP-variabler mangler | Sett `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` i Vercel. Digest kjører uten å sende e-post inntil SMTP er på plass. |
| `500 Cron error` på sync etter auth | Supabase/Stortinget-feil i handler | Sjekk Vercel runtime logs for `Cron sync-issues error`. Verifiser `SUPABASE_SERVICE_ROLE_KEY` og at Stortinget-API er oppe. |

Forventet suksess: `{"ok":true,...}` med HTTP `200`.

## Motforslag horingsinnspill

Workflow-kilde: [`hearing-innspill-package.workflow.ts`](hearing-innspill-package.workflow.ts)

Appen kaller `N8N_HEARING_INNSPILL_WEBHOOK_URL` når et motforslag når
støtteterskelen. n8n mottar JSON + Markdown. Dette er **ikke** innsending til
et Stortinget-API — rapporten e-postes/lagres, og offisielt innspill lastes
opp på stortinget.no.

```bash
N8N_HEARING_INNSPILL_WEBHOOK_URL=https://n8n.heyklever.app/webhook/folkets-hearing-innspill
N8N_HEARING_INNSPILL_WEBHOOK_TOKEN=
```

**Live workflow:** https://n8n.heyklever.app/workflow/VX3uRDi7cVRwpxuQ

n8n forbereder rapporten og kaller `POST /api/ops/n8n-notify` (`x-cron-secret`) som logger til `n8n_ops_events` og e-poster admin. Fyll inn `cronSecret` i noden «Notify settings».

## Pipeline-helse

Workflow-kilde: [`pipeline-health.workflow.ts`](pipeline-health.workflow.ts)

**Live workflow:** https://n8n.heyklever.app/workflow/m6lHrqTxSVdJTcma

Daglig 08:00 + `POST /webhook/folkets-pipeline-health`. Teller pending chunks og manglende sammendrag. Catch-up av embeddings og første manglende AI-sammendrag. Varsel via `/api/ops/n8n-notify` når køen er stor.

```bash
N8N_PIPELINE_HEALTH_WEBHOOK_URL=https://n8n.heyklever.app/webhook/folkets-pipeline-health
N8N_PIPELINE_HEALTH_WEBHOOK_TOKEN=
```

### Kontrollert innføring av webhook-autentisering

Webhookene over har hver sin Header Auth-credential i n8n med headernavn
`X-FM-Webhook-Token`: «FM Hearing Innspill Webhook Token» og «FM Pipeline Health
Webhook Token». Bruk to forskjellige, sterke tilfeldige hemmeligheter, og ikke
gjenbruk AI-sammendrag-, research- eller cron-verdier. Ikke legg verdiene inn i repo,
workflow-kilde, logger eller URL.

1. Kartlegg de faktiske kallere og gjeldende publisert workflow. Bevar en
   verifisert, kryptert eksport eller kjent tidligere versjon. Ikke overskriv lokale
   workflow-endringer med SDK-kilden. Stage kun credential-binding og
   `authentication: 'headerAuth'` på riktig webhook-trigger.
2. Opprett begge credentials i n8n. Sett samme tilhørende server-only token på
   **fm-web** (`N8N_HEARING_INNSPILL_WEBHOOK_TOKEN`, brukes av
   `/api/cron/package-opinion-innspill`) og **fm-admin**
   (`N8N_PIPELINE_HEALTH_WEBHOOK_TOKEN`, brukes av begge admin-rutene som
   kaller `preparePipelineCatchup`). Kontroller at ingen ekstra live-kallere
   mangler token. Deploy og verifiser begge apper **før** du publiserer
   mottakerens headerAuth. Kalleren utelater header når token ikke er satt for å
   støtte denne overgangsfasen; dette alene sikrer ikke live-webhooken.
3. Verifiser i isolert test (uten rapport, e-post eller AI-jobber) at korrekt
   header godtas, manglende eller feil header avvises og redirect ikke følges.
   Publiser hver kontrollert versjon først etter at kalleren er klar.
   Daglig pipeline-helsesjekk skal forbli aktiv og uendret.
4. Etter cutover, verifiser at uautentiserte forespørsler avvises **uten å starte
   en execution**. Ikke send syntetisk rapport eller trigger catch-up i produksjon
   for å teste: følg neste ordinære kjøring og kontroller utfallet. Ingen
   automatisk import eller publisering fra repo. Ved feil, stopp videre rollout,
   behold credentials og gjenopprett forrige verifiserte workflow før eventuelt
   rollback av appkonfigurasjon.

## n8n feilvarsling

In-workflow-kilde: [`in-workflow-error-notify.ts`](in-workflow-error-notify.ts) — brukt av app-cron, AI-sammendrag, embeddings, motforslag og pipeline-helse.

Delt handler-kilde: [`ops-error-handler.workflow.ts`](ops-error-handler.workflow.ts)

**Live delt handler:** https://n8n.heyklever.app/workflow/iBNVwqPIsvf0JmTc

Live bruker `settings.errorWorkflow` mot den delte handleren. Kilden har i tillegg Error Trigger → `/api/ops/n8n-notify` i hver produksjonsflyt, så Ollama/HTTP-feil har en dokumentert fallback uten å være console-only. Ikke publish/unpublish og ikke sett live `settings.errorWorkflow` fra denne endringen. Fyll `cronSecret` i «Error notify settings» når flytene synces.

App-side backup (uavhengig av n8n Error Trigger):

```bash
curl -sS -H "x-cron-secret: $CRON_SECRET" \
  "https://www.folkets-meninger.no/api/cron/n8n-retry"
```

`n8n-retry` køer manglende AI-sammendrag og pending embeddings via eksisterende webhooks.

## Aksjonsfangst — Reddit (interessesignal)

`workflows/n8n/action-capture-reddit.shared.ts` holder **kun** `redditLinkClusterKeyHint` og `REDDIT_CLUSTER_KEY_PATCH_JS` (cluster_key når lenke peker på ekstern artikkel). Reddit-innhenting skjer via **Arctic Shift** → `n8n_upsert_reddit_signals` (se `docs/n8n/reddit-signals-contract.md`), ikke reddit.com-RSS i repoet.

Sync til live n8n: **Folkets Aksjoner – fase 1 fangst** (`0ptiRfF2qPgu6flm`).

## Reddit svarverdi (`reply_worth`)

Workflow-kilde: [`reddit-reply-worth.workflow.ts`](reddit-reply-worth.workflow.ts) · [`reddit-reply-worth.shared.ts`](reddit-reply-worth.shared.ts).

Schedule (15 min) → `n8n_list_reddit_reply_worth_candidates` → heuristikk-gate → Ollama JSON → `n8n_set_reddit_reply_worth`. Scorer kun metadata (ingen selftext). Kontrakt: `docs/n8n/reddit-reply-worth-contract.md`. Krever migrasjon `20261122140000_reddit_reply_worth.sql`. **Deploy manuelt** — ikke importer JSON til prod uten eier-prosess.

## Bloggutkast (`POST /api/ops/blog/drafts`)

App-endepunkt (ikke fm-cms direkte): `POST https://www.folkets-meninger.no/api/ops/blog/drafts` med header `x-cron-secret`.

Suksess (`200`): `{ id, slug, adminUrl, created, cmsStatus }` hvor `cmsStatus` er `draft`, `published` eller `unknown`.

**Idempotent retry:** samme `source_event` kan gi `created: false` og `200`. Flyten **må** sjekke `cmsStatus` — bare `draft` betyr at utkastet finnes og retry kan avsluttes stille. `published` og `unknown` skal varsles / manuell sjekk i CMS (som utilsiktet publisering), ikke behandles som «utkast finnes».

Feil (`4xx`/`5xx`): JSON `{ error, id?, slug?, adminUrl?, cmsStatus? }` når CMS har lagret en rad (f.eks. utkast forventet men `published`).

## Deploy fra repo

Valider via n8n-mcp: `validate_workflow`. Opprett/publish (`create_workflow_from_code` → `publish_workflow`) og sett live `settings.errorWorkflow` bare når det er et bevisst deploy-steg — ikke fra kilde-fallback-PRen. In-workflow Error Trigger er allerede i `*.workflow.ts`.
